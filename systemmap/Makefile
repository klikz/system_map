# ============================================================
#  Tizimlar Xaritasi (SystemMap) — boshqaruv buyruqlari
#  Windows VA Ubuntu/Linux'da ishlaydi.
#
#  make start   — backend va frontend'ni ishga tushiradi
#  make build   — frontend + backend'ni build qiladi
#  make push    — o'zgarishlarni GitHub'ga yuklaydi
#  make update  — GitHub'dan yangilanishlarni oladi
#
#  Misollar:
#    make push MSG="Inspector yaxshilandi"
#    make push URL=https://github.com/user/repo.git   (birinchi marta)
# ============================================================

REMOTE ?= origin
URL    ?=
MSG    ?= Loyiha yangilandi

# ---------- OS aniqlash ----------
ifeq ($(OS),Windows_NT)
  SHELL   := cmd.exe
  NULLD   := nul
  CD      := cd /d
  BIN     := systemmap.exe
  BLANK   := echo.
  # remote tekshiruvi (cmd sintaksisi)
  CHECK_REMOTE := git remote get-url $(REMOTE) >nul 2>&1 || (echo Xato: "$(REMOTE)" remote topilmadi.&echo Birinchi marta shunday qiling: make push URL=https://github.com/USER/REPO.git&exit /b 1)
else
  SHELL   := /bin/sh
  NULLD   := /dev/null
  CD      := cd
  BIN     := systemmap
  BLANK   := echo
  # remote tekshiruvi (sh sintaksisi)
  CHECK_REMOTE := git remote get-url $(REMOTE) >$(NULLD) 2>&1 || { echo "Xato: $(REMOTE) remote topilmadi."; echo "Birinchi marta shunday qiling: make push URL=https://github.com/USER/REPO.git"; exit 1; }
endif

.PHONY: help start build push update

help:
	@echo Buyruqlar:
	@echo   make start    - Backend 8080 va frontend 5173 ni ishga tushirish
	@echo   make build    - Frontend + backend build, natija build/ papkasida
	@echo   make push     - O'zgarishlarni commit qilib GitHub'ga yuborish
	@echo   make update   - GitHub'dan so'nggi versiyani olish
	@$(BLANK)
	@echo   make push MSG=...    - Boshqa commit xari bilan
	@echo   make push URL=...    - Remote birinchi marta shu buyruqda URL bilan beriladi

# ---------- ishga tushirish (development) ----------
ifeq ($(OS),Windows_NT)
start:
	@echo Backend va frontend ishga tushirilmoqda...
	@start "systemmap-backend" cmd /c "go run . || (echo Backend to'xtadi! & pause)"
	@start "systemmap-frontend" cmd /c "$(CD) frontend && npm run dev || (echo Frontend to'xtadi! & pause)"
	@$(BLANK)
	@echo Tayyor! Brauzerda oching: http://localhost:<DEV_PORT>
	@echo Backend API: http://localhost:<PORT> — portlar .env faylida
else
start:
	@echo Backend va frontend ishga tushirilmoqda...
	@nohup go run . > /tmp/systemmap-backend.log 2>&1 & echo $$! > .pid-backend
	@(cd frontend && nohup npm run dev > /tmp/systemmap-frontend.log 2>&1 & echo $$! > .pid-frontend)
	@$(BLANK)
	@echo Tayyor! Brauzerda oching: http://localhost:<DEV_PORT>
	@echo Backend API: http://localhost:<PORT> — portlar .env faylida
	@echo Loglar: /tmp/systemmap-backend.log, /tmp/systemmap-frontend.log
	@echo "To'xtatish: kill $$(cat .pid-backend .pid-frontend 2>/dev/null)"
endif

# ---------- to'liq build (natija: build/ papkasi) ----------
ifeq ($(OS),Windows_NT)
build:
	@echo 1/3: Frontend build - vite, natija web/ papkasida ...
	@$(CD) frontend && npm install --no-audit --no-fund && npm run build
	@echo 2/3: Backend build - go build ...
	@if not exist build mkdir build
	@go build -ldflags "-s -w" -o build\$(BIN) .
	@echo 3/3: build/ papkasiga yig'ish ...
	@xcopy /e /i /y /q web build\web >nul
	@copy /y .env.example build\ >nul
	@copy /y start.bat build\ >nul
	@$(BLANK)
	@echo Build tugadi! Hammasi build/ papkasida: $(BIN), web/, start.bat, .env.example
	@echo Eslatma: migratsiya server ishga tushganda avtomatik bajariladi.
else
build:
	@echo 1/3: Frontend build - vite, natija web/ papkasida ...
	@$(CD) frontend && npm install --no-audit --no-fund && npm run build
	@echo 2/3: Backend build - go build ...
	@mkdir -p build
	@go build -ldflags "-s -w" -o build/$(BIN) .
	@echo 3/3: build/ papkasiga joylash ...
	@rm -rf build/web && cp -r web build/web && cp .env.example build/
	@$(BLANK)
	@echo Build tugadi! Hammasi build/ papkasida: $(BIN), web/, .env.example
	@echo Eslatma: migratsiya server ishga tushganda avtomatik bajariladi.
endif

# ---------- GitHub'ga yuklash ----------
push:
	@$(CHECK_REMOTE)
	@git add -A :/
	@git commit -m "$(MSG)" || echo Izoh: commit qilish uchun yangi o'zgarishlar yo'q.
	@git push $(REMOTE) HEAD
	@echo Yuklandi: $(REMOTE)/$(shell git branch --show-current)

# ---------- GitHub'dan yangilash ----------
update:
	@$(CHECK_REMOTE)
	@git pull $(REMOTE)
	@$(BLANK)
	@echo Yangilandi! Yangi versiyani qurish uchun: make build
