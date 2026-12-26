// Tizimlar Xaritasi — backend skelet
// Go + SQLite (modernc.org/sqlite — cgo'siz, toza Go)
package main

import (
	"database/sql"
	"embed"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

//go:embed all:web
var webFS embed.FS

const dbFile = "systemmap.db"

func main() {
	loadEnvFile()

	// CLI rejim: systemmap.exe --backup — server ishlab turganda ham ishlaydi
	if len(os.Args) > 1 && os.Args[1] == "--backup" {
		runBackupOnly()
		return
	}

	db, err := sql.Open("sqlite", dbFile+"?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	if err := migrate(db); err != nil {
		log.Fatal("migrate: ", err)
	}
	if err := seedAdmin(db); err != nil {
		log.Fatal("seed: ", err)
	}

	s := &Server{db: db}

	mux := http.NewServeMux()

	// Auth
	mux.HandleFunc("POST /api/auth/login", s.login)
	mux.HandleFunc("POST /api/auth/logout", s.logout)
	mux.HandleFunc("GET /api/me", s.auth(s.me))
	mux.HandleFunc("POST /api/auth/change-password", s.auth(s.changePassword))

	// Zaxira (admin)
	mux.HandleFunc("POST /api/backup", s.authAdmin(s.backup))

	// Joylashuvni reset (admin)
	mux.HandleFunc("POST /api/layout/reset", s.authAdmin(s.resetLayout))

	// Odoo import (admin)
	mux.HandleFunc("POST /api/odoo/check", s.authAdmin(s.odooCheck))
	mux.HandleFunc("POST /api/odoo/import", s.authAdmin(s.odooImport))

	// Introspection: MySQL/PostgreSQL/OData (admin)
	mux.HandleFunc("POST /api/introspect/mysql", s.authAdmin(s.introspectMySQL))
	mux.HandleFunc("POST /api/introspect/postgres", s.authAdmin(s.introspectPostgres))
	mux.HandleFunc("POST /api/introspect/odata", s.authAdmin(s.introspectOData))
	mux.HandleFunc("POST /api/introspect/import", s.authAdmin(s.introspectImport))

	// Foydalanuvchilar (admin)
	mux.HandleFunc("GET /api/users", s.authAdmin(s.listUsers))
	mux.HandleFunc("POST /api/users", s.authAdmin(s.createUser))
	mux.HandleFunc("PUT /api/users/{id}", s.authAdmin(s.updateUser))
	mux.HandleFunc("DELETE /api/users/{id}", s.authAdmin(s.deleteUser))

	// CRUD (yozish uchun admin kerak)
	mux.HandleFunc("GET /api/systems", s.auth(s.listSystems))
	mux.HandleFunc("POST /api/systems", s.authAdmin(s.createSystem))
	mux.HandleFunc("PUT /api/systems/{id}", s.authAdmin(s.updateSystem))
	mux.HandleFunc("DELETE /api/systems/{id}", s.authAdmin(s.deleteSystem))

	mux.HandleFunc("GET /api/stores", s.auth(s.listStores))
	mux.HandleFunc("POST /api/stores", s.authAdmin(s.createStore))
	mux.HandleFunc("PUT /api/stores/{id}", s.authAdmin(s.updateStore))
	mux.HandleFunc("DELETE /api/stores/{id}", s.authAdmin(s.deleteStore))

	mux.HandleFunc("GET /api/connections", s.auth(s.listConnections))
	mux.HandleFunc("POST /api/connections", s.authAdmin(s.createConnection))
	mux.HandleFunc("PUT /api/connections/{id}", s.authAdmin(s.updateConnection))
	mux.HandleFunc("DELETE /api/connections/{id}", s.authAdmin(s.deleteConnection))

	mux.HandleFunc("GET /api/graph", s.auth(s.graph))
	mux.HandleFunc("GET /api/audit", s.authAdmin(s.audit))

	// Eksport (Excel/CSV)
	mux.HandleFunc("GET /api/export/systems.csv", s.auth(s.exportSystems))
	mux.HandleFunc("GET /api/export/stores.csv", s.auth(s.exportStores))
	mux.HandleFunc("GET /api/export/connections.csv", s.auth(s.exportConnections))
	mux.HandleFunc("GET /api/export/all.xlsx", s.auth(s.exportXLSX))

	// Annotatsiyalar
	mux.HandleFunc("GET /api/annotations", s.auth(s.listAnnotations))
	mux.HandleFunc("POST /api/annotations", s.authAdmin(s.createAnnotation))
	mux.HandleFunc("PUT /api/annotations/{id}", s.authAdmin(s.updateAnnotation))
	mux.HandleFunc("DELETE /api/annotations/{id}", s.authAdmin(s.deleteAnnotation))

	// Qidiruv
	mux.HandleFunc("GET /api/search/systems", s.auth(s.searchSystems))

	// Versiyalar tarixi
	mux.HandleFunc("GET /api/revisions", s.auth(s.listRevisions))
	mux.HandleFunc("POST /api/revisions/{id}/restore", s.authAdmin(s.restoreRevision))

	// Frontend (React build keyinroq shu yerga embed qilinadi)
	sub, _ := fs.Sub(webFS, "web")
	mux.Handle("/", http.FileServer(http.FS(sub)))

	// Manzil: LISTEN (to'liq, eski usul) > HOST+PORT (.env / muhit o'zgaruvchisi)
	addr := os.Getenv("LISTEN")
	if addr == "" {
		addr = orDefault(os.Getenv("HOST"), "0.0.0.0") + ":" + orDefault(os.Getenv("PORT"), "8080")
	}
	log.Println("Tizimlar Xaritasi:", addr)
	log.Fatal(http.ListenAndServe(addr, logMW(mux)))
}

// loadEnvFile — .env faylini o'qib muhit o'zgaruvchilariga o'rnatadi.
// Avval ish papkasidagi .env, topilmasa executable yonidagi .env qidiriladi.
// Haqiqiy muhit o'zgaruvchilari (export PORT=...) .env dan ustun — standart konvensiya.
func loadEnvFile() {
	candidates := []string{".env"}
	if exe, err := os.Executable(); err == nil {
		candidates = append(candidates, filepath.Join(filepath.Dir(exe), ".env"))
	}
	for _, p := range candidates {
		b, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(b), "\n") {
			line = strings.TrimSpace(line)
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			k, v, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			k, v = strings.TrimSpace(k), strings.TrimSpace(v)
			v = strings.Trim(v, `"'`)
			if k != "" && os.Getenv(k) == "" {
				os.Setenv(k, v)
			}
		}
		return // faqat birinchi topilgan fayl ishlatiladi
	}
}

// ---- yordamchilar ----

// runBackupOnly — --backup CLI rejimi: SQLite VACUUM INTO orqali xavfsiz nusxa
func runBackupOnly() {
	db, err := sql.Open("sqlite", dbFile)
	if err != nil {
		log.Fatal("db ochildi emas: ", err)
	}
	defer db.Close()
	if err := os.MkdirAll("backups", 0755); err != nil {
		log.Fatal(err)
	}
	name := "backups/systemmap-" + time.Now().Format("2006-01-02_150405") + ".db"
	if _, err := db.Exec("VACUUM INTO ?", name); err != nil {
		log.Fatal("backup yaratilmadi: ", err)
	}
	log.Println("Zaxira yaratildi:", name)
}

func logMW(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log.Printf("%s %s", r.Method, r.URL.Path)
		next.ServeHTTP(w, r)
	})
}

func sendJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	enc := newJSONEnc(w)
	enc.Encode(v)
}

func fail(w http.ResponseWriter, code int, msg string) {
	sendJSON(w, code, map[string]string{"error": msg})
}

func clean(s string) string { return strings.TrimSpace(s) }
