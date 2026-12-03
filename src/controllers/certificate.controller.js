'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { Certificate, Enrollment, Course, User, sequelize } = require('../models');
const blockchain = require('../services/blockchainService');
const { isCompletedEnrollment, sha256 } = require('../services/certificateIntegrity');

const outputDir = path.resolve(process.env.CERTIFICATES_DIR || 'storage/certificates');

function httpError(status, code, message) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
}

async function createPdf({ user, course, code, verificationUrl, outputPath }) {
  await fs.promises.mkdir(path.dirname(outputPath), { recursive: true });
  const qrBuffer = await QRCode.toBuffer(verificationUrl, {
    errorCorrectionLevel: 'H',
    margin: 1,
    width: 220
  });

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 55, bottom: 55, left: 65, right: 65 }
    });
    const stream = fs.createWriteStream(outputPath);
    stream.once('finish', resolve);
    stream.once('error', reject);
    doc.once('error', reject);
    doc.pipe(stream);
    doc.fontSize(16).fillColor('#555').text('PLATAFORMA DE CURSOS', { align: 'center' });
    doc.moveDown(1.5).fontSize(32).fillColor('#172554')
      .text('CERTIFICADO DE FINALIZACIÓN', { align: 'center' });
    doc.moveDown(1.5).fontSize(17).fillColor('#333')
      .text('Se otorga el presente certificado a:', { align: 'center' });
    doc.moveDown(0.6).fontSize(28).fillColor('#111').text(user.name, { align: 'center' });
    doc.moveDown(0.8).fontSize(17).fillColor('#333')
      .text('Por haber completado satisfactoriamente el curso:', { align: 'center' });
    doc.moveDown(0.5).fontSize(23).fillColor('#172554').text(course.title, { align: 'center' });
    doc.moveDown(1).fontSize(10).fillColor('#555')
      .text(`Código de verificación: ${code}`, { align: 'center' });
    doc.image(qrBuffer, 690, 420, { width: 105 });
    doc.fontSize(9).fillColor('#555')
      .text('Escanea el código QR para consultar la validez del certificado.', 630, 530, {
        width: 220,
        align: 'center'
      });
    doc.fontSize(10).text(`Fecha de emisión: ${new Date().toLocaleDateString('es-MX')}`, 65, 520);
    doc.end();
  });
}

exports.issue = async (req, res, next) => {
  let generatedPath;
  try {
    const enrollmentId = Number(req.params.enrollmentId);
    if (!Number.isSafeInteger(enrollmentId) || enrollmentId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ENROLLMENT_ID', message: 'El ID de inscripción no es válido.' }
      });
    }
    if (!blockchain.writeConfigurationPresent()) {
      return res.status(503).json({
        success: false,
        error: {
          code: 'BLOCKCHAIN_NOT_CONFIGURED',
          message: 'El registro de certificados no está configurado en la testnet.'
        }
      });
    }

    const result = await sequelize.transaction(async (transaction) => {
      const enrollment = await Enrollment.findByPk(enrollmentId, {
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      if (!enrollment) throw httpError(404, 'ENROLLMENT_NOT_FOUND', 'Inscripción no encontrada.');
      if (Number(enrollment.userId) !== Number(req.user.id) && req.user.role !== 'admin') {
        throw httpError(403, 'FORBIDDEN', 'No puedes emitir el certificado de otra persona.');
      }
      if (!isCompletedEnrollment(enrollment)) {
        throw httpError(409, 'COURSE_NOT_COMPLETED', 'El curso debe estar completado al 100%.');
      }

      const existing = await Certificate.findOne({
        where: { enrollmentId: enrollment.id },
        transaction,
        lock: transaction.LOCK.UPDATE
      });
      if (existing) {
        return {
          existing: true,
          data: {
            id: existing.id,
            verificationCode: existing.verificationCode,
            sha256: existing.sha256,
            blockchainTx: existing.blockchainTx
          }
        };
      }

      const [user, course] = await Promise.all([
        User.findByPk(enrollment.userId, { transaction }),
        Course.findByPk(enrollment.courseId, { transaction })
      ]);
      if (!user || !course) {
        throw httpError(404, 'RELATED_RECORD_NOT_FOUND', 'No se encontraron los datos del usuario o curso.');
      }

      const verificationCode = crypto.randomUUID();
      generatedPath = path.join(outputDir, `${verificationCode}.pdf`);
      const baseUrl = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
      const verificationUrl = `${baseUrl}/api/v1/certificates/verify/${verificationCode}`;
      await createPdf({ user, course, code: verificationCode, verificationUrl, outputPath: generatedPath });

      const fileHash = sha256(await fs.promises.readFile(generatedPath));
      const chain = await blockchain.registerHash(fileHash, verificationCode);
      const certificate = await Certificate.create({
        enrollmentId: enrollment.id,
        userId: user.id,
        courseId: course.id,
        verificationCode,
        filePath: generatedPath,
        sha256: fileHash,
        blockchainTx: chain.transactionHash,
        blockchainNetwork: chain.network
      }, { transaction });

      return {
        existing: false,
        data: {
          id: certificate.id,
          verificationCode,
          sha256: fileHash,
          blockchainTx: chain.transactionHash,
          downloadUrl: `/api/v1/certificates/${verificationCode}/pdf`,
          verificationUrl
        }
      };
    });

    return res.status(result.existing ? 200 : 201).json({
      success: true,
      ...(result.existing ? { message: 'El certificado ya existe.' } : {}),
      data: result.data
    });
  } catch (error) {
    if (generatedPath) await fs.promises.unlink(generatedPath).catch(() => {});
    return next(error);
  }
};

exports.download = async (req, res, next) => {
  try {
    const certificate = await Certificate.findOne({
      where: { verificationCode: req.params.code }
    });
    if (!certificate) {
      return res.status(404).json({
        success: false,
        error: { code: 'CERTIFICATE_NOT_FOUND', message: 'Certificado no encontrado.' }
      });
    }
    if (Number(certificate.userId) !== Number(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'No puedes descargar este certificado.' }
      });
    }
    return res.download(certificate.filePath, `certificado-${certificate.verificationCode}.pdf`);
  } catch (error) {
    return next(error);
  }
};

exports.verify = async (req, res, next) => {
  try {
    const certificate = await Certificate.findOne({
      where: { verificationCode: req.params.code }
    });
    if (!certificate) {
      return res.status(404).json({
        success: true,
        data: { valid: false, reason: 'CERTIFICATE_NOT_FOUND' }
      });
    }

    let file;
    try {
      file = await fs.promises.readFile(certificate.filePath);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return res.status(200).json({
          success: true,
          data: { valid: false, reason: 'CERTIFICATE_FILE_MISSING' }
        });
      }
      throw error;
    }

    const fileMatches = sha256(file) === certificate.sha256;
    const blockchainConfigured = blockchain.readConfigurationPresent();
    const blockchainMatches = fileMatches && blockchainConfigured
      ? await blockchain.verifyHash(certificate.sha256, certificate.verificationCode)
      : false;
    const [user, course] = await Promise.all([
      User.findByPk(certificate.userId),
      Course.findByPk(certificate.courseId)
    ]);

    return res.status(200).json({
      success: true,
      data: {
        valid: Boolean(fileMatches && blockchainMatches),
        fileMatches,
        blockchainConfigured,
        blockchainMatches: Boolean(blockchainMatches),
        student: user?.name || null,
        course: course?.title || null,
        issuedAt: certificate.createdAt,
        sha256: certificate.sha256,
        blockchainTx: certificate.blockchainTx,
        network: certificate.blockchainNetwork
      }
    });
  } catch (error) {
    return next(error);
  }
};
