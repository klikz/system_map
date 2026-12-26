# ============================================================
#  Tizimlar Xaritasi (SystemMap) — boshqaruv buyruqlari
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

.PHONY: help start build push update

help:
	@echo Buyruqlar:
	@echo   make start          Backend (8080) va frontend (5173) ni ishga tushirish
	@echo   make build          Frontend (vite) + backend (go) build, migratsiya avtomatik
	@echo   make push           O'zgarishlarni commit qilib GitHub'ga yuborish
	@echo   make update         GitHub'dan so'nggi versiyani olish
	@echo.
	@echo   make push MSG="..."      Boshqa commit xari bilan
	@echo   make push URL=https://...  Remote birinchi marta qo'shish

# ---------- ishga tushirish (development) ----------
start:
	@echo Backend va frontend ishga tushirilmoqda...
	@start "systemmap-backend" cmd /c "go run . || (echo Backend to'xtadi! & pause)"
	@start "systemmap-frontend" cmd /c "cd /d frontend && npm run dev || (echo Frontend to'xtadi! & pause)"
	@echo.
	@echo Tayyor! Brauzerda oching: http://localhost:5173
	@echo Backend API: http://localhost:8080

# ---------- to'liq build ----------
build:
	@echo [1/2] Frontend build (vite -E web/) ...
	@cd frontend && npm install --no-audit --no-fund && npm run build
	@echo [2/2] Backend build (go build) ...
	@go build -ldflags "-s -w" -o systemmap.exe .
	@echo.
	@echo Build tugadi! systemmap.exe va web/ tayyor.
	@echo Eslatma: migratsiya server ishga tushganda avtomatik bajariladi.

# ---------- GitHub'ga yuklash ----------
push:
	@git remote get-url $(REMOTE) >nul 2>&1 || (echo Xato: "$(REMOTE)" remote topilmadi.&echo Birinchi marta shunday qiling: make push URL=https://github.com/USER/REPO.git&exit /b 1)
	@git add -A
	@git commit -m "$(MSG)" || echo Izoh: commit qilinadigan o'zgarish topilmadi.
	@git push $(REMOTE) HEAD
	@echo GitHub'ga yuklandi: $(REMOTE)/$(shell git branch --show-current)

# ---------- GitHub'dan yangilash ----------
update:
	@git remote get-url $(REMOTE) >nul 2>&1 || (echo Xato: "$(REMOTE)" remote topilmadi.&exit /b 1)
	@git pull $(REMOTE)
	@echo.
	@echo Yangilandi! Yangi versiyani qurish uchun: make build
