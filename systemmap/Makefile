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
	@echo   make build    - Frontend + backend build, migratsiya avtomatik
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

# ---------- to'liq build ----------
build:
	@echo 1/2: Frontend build - vite, natija web/ papkasida ...
	@$(CD) frontend && npm install --no-audit --no-fund && npm run build
	@echo 2/2: Backend build - go build ...
	@go build -ldflags "-s -w" -o $(BIN) .
	@$(BLANK)
	@echo Build tugadi! $(BIN) va web/ tayyor.
	@echo Eslatma: migratsiya server ishga tushganda avtomatik bajariladi.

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
