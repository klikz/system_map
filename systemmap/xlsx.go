package main

// xlsx.go — haqiqiy .xlsx eksport (3 varaq: tizimlar, joylar, bog'liqliklar)

import (
	"net/http"

	"github.com/xuri/excelize/v2"
)

func (s *Server) exportXLSX(w http.ResponseWriter, r *http.Request) {
	f := excelize.NewFile()
	defer f.Close()

	headStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "#FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"714B67"}, Pattern: 1},
		Alignment: &excelize.Alignment{Vertical: "center"},
	})

	// --- Varaq 1: Tizimlar ---
	sheet := "Tizimlar"
	f.SetSheetName("Sheet1", sheet)
	headers := []string{"ID", "Nomi", "Turi", "Rang", "Tavsif", "Yaratilgan"}
	for i, h := range headers {
		cell, _ := excelize.CoordinatesToCellName(i+1, 1)
		f.SetCellValue(sheet, cell, h)
		f.SetCellStyle(sheet, cell, cell, headStyle)
	}
	rows, err := s.db.Query("SELECT id,name,kind,color,description,created_at FROM systems ORDER BY name")
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	row := 2
	for rows.Next() {
		var id int
		var name, kind, color, desc, created string
		rows.Scan(&id, &name, &kind, &color, &desc, &created)
		f.SetCellValue(sheet, cellOf(1, row), id)
		f.SetCellValue(sheet, cellOf(2, row), name)
		f.SetCellValue(sheet, cellOf(3, row), kind)
		f.SetCellValue(sheet, cellOf(4, row), color)
		f.SetCellValue(sheet, cellOf(5, row), desc)
		f.SetCellValue(sheet, cellOf(6, row), created)
		row++
	}
	rows.Close()
	f.SetColWidth(sheet, "A", "F", 22)

	// --- Varaq 2: Ma'lumot joylari ---
	sheet2 := "Ma'lumot joylari"
	f.NewSheet(sheet2)
	headers2 := []string{"ID", "Tizim", "Nomi", "Turi", "Texnik ref", "Muhim maydonlar", "Tavsif"}
	for i, h := range headers2 {
		cell, _ := excelize.CoordinatesToCellName(i+1, 1)
		f.SetCellValue(sheet2, cell, h)
		f.SetCellStyle(sheet2, cell, cell, headStyle)
	}
	rows2, err := s.db.Query(`SELECT d.id, sys.name, d.name, d.kind, d.ref, d.key_fields, d.description
		FROM data_stores d JOIN systems sys ON sys.id=d.system_id ORDER BY sys.name, d.name`)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	row = 2
	for rows2.Next() {
		var id int
		var sysName, name, kind, ref, kf, desc string
		rows2.Scan(&id, &sysName, &name, &kind, &ref, &kf, &desc)
		f.SetCellValue(sheet2, cellOf(1, row), id)
		f.SetCellValue(sheet2, cellOf(2, row), sysName)
		f.SetCellValue(sheet2, cellOf(3, row), name)
		f.SetCellValue(sheet2, cellOf(4, row), kind)
		f.SetCellValue(sheet2, cellOf(5, row), ref)
		f.SetCellValue(sheet2, cellOf(6, row), kf)
		f.SetCellValue(sheet2, cellOf(7, row), desc)
		row++
	}
	rows2.Close()
	f.SetColWidth(sheet2, "A", "G", 24)

	// --- Varaq 3: Bog'liqliklar ---
	sheet3 := "Bog'liqliklar"
	f.NewSheet(sheet3)
	headers3 := []string{"ID", "Manba tizim", "Manzil tizim", "Manba joy", "Manzil joy",
		"Nomi", "Yo'nalish", "Protokol", "Format", "Jadval", "Transformatsiya", "Tavsif"}
	for i, h := range headers3 {
		cell, _ := excelize.CoordinatesToCellName(i+1, 1)
		f.SetCellValue(sheet3, cell, h)
		f.SetCellStyle(sheet3, cell, cell, headStyle)
	}
	rows3, err := s.db.Query(`SELECT c.id, fs.name, ts.name,
		COALESCE(dfs.name,''), COALESCE(dts.name,''),
		c.label, c.direction, c.protocol, c.format, c.schedule, c.transform, c.description
		FROM connections c
		JOIN systems fs ON fs.id=c.from_system_id
		JOIN systems ts ON ts.id=c.to_system_id
		LEFT JOIN data_stores dfs ON dfs.id=c.from_store_id
		LEFT JOIN data_stores dts ON dts.id=c.to_store_id
		ORDER BY c.id`)
	if err != nil {
		fail(w, 500, err.Error())
		return
	}
	row = 2
	for rows3.Next() {
		var id int
		var fsName, tsName, dfsName, dtsName string
		var label, dir, proto, format, sched, tr, desc string
		rows3.Scan(&id, &fsName, &tsName, &dfsName, &dtsName, &label, &dir, &proto, &format, &sched, &tr, &desc)
		vals := []any{id, fsName, tsName, dfsName, dtsName, label, dir, proto, format, sched, tr, desc}
		for i, v := range vals {
			f.SetCellValue(sheet3, cellOf(i+1, row), v)
		}
		row++
	}
	rows3.Close()
	f.SetColWidth(sheet3, "A", "L", 20)

	w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	w.Header().Set("Content-Disposition", `attachment; filename="tizimlar-xaritasi.xlsx"`)
	if err := f.Write(w); err != nil {
		fail(w, 500, err.Error())
	}
}

func cellOf(col, row int) string {
	c, _ := excelize.CoordinatesToCellName(col, row)
	return c
}