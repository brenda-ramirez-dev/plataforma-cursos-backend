@echo off
setlocal

where docker >nul 2>nul
if errorlevel 1 (
  echo Error: Docker Desktop no esta instalado o no esta iniciado.
  pause
  exit /b 1
)

if exist .env goto :start_docker

echo Generando configuracion local ^(.env^) con credenciales aleatorias...
powershell -NoProfile -Command "$d=[guid]::NewGuid().ToString('N').Substring(0,20); $j=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N'); $a=[guid]::NewGuid().ToString('N').Substring(0,16); $u=[guid]::NewGuid().ToString('N').Substring(0,16); $envLines=@('PORT=3000','NODE_ENV=development','POSTGRES_DB=cursos_db','POSTGRES_USER=cursos_app',('{0}={1}' -f 'POSTGRES_PASSWORD',$d),('{0}={1}' -f 'JWT_SECRET',$j),'JWT_EXPIRES_IN=24h','APP_BASE_URL=http://localhost:3000','AUTO_SEED_DEMO=true','ADMIN_NAME=Admin Plataforma','ADMIN_EMAIL=admin@cursoscloud.com',('{0}={1}' -f 'ADMIN_PASSWORD',$a),('{0}={1}' -f 'DEMO_USER_PASSWORD',$u),'PAYMENT_CURRENCY=USD','PAYPAL_BASE_URL=https://api-m.sandbox.paypal.com','BLOCKCHAIN_NETWORK=sepolia','CERTIFICATES_DIR=/app/storage/certificates'); Set-Content -Path .env -Value $envLines -Encoding ascii; $credLines=@('=== CREDENCIALES LOCALES DE EVALUACION ===','API Base:      http://localhost:3000/api/v1','Swagger UI:    http://localhost:3000/api-docs','Health Check:  http://localhost:3000/health','','[Administrador]','  Correo:      admin@cursoscloud.com',('  Contrasena:  {0}' -f $a),'','[Instructor]','  Correo:      instructor@cursoscloud.com',('  Contrasena:  {0}' -f $u),'','[Estudiantes con cursos, progreso y pagos precargados]','  Correo 1:    estudiante@cursoscloud.com','  Correo 2:    sofia@cursoscloud.com',('  Contrasena:  {0}' -f $u)); Set-Content -Path CREDENCIALES_DEMO.txt -Value $credLines -Encoding ascii"

:start_docker
echo Levantando PostgreSQL + API con datos precargados...
docker compose up --build -d

echo.
echo ============================================================
echo  PLATAFORMA DE CURSOS LISTA PARA PROBAR
echo ============================================================
if exist CREDENCIALES_DEMO.txt (
  type CREDENCIALES_DEMO.txt
) else (
  echo Swagger UI:  http://localhost:3000/api-docs
  echo Health:      http://localhost:3000/health
)
echo ============================================================
echo Para detener todo: docker compose down
pause
