package main

import (
	"embed"
	"log"
	"os"
	"path/filepath"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"

	"rekapjersey/internal/app"
)

// frontend/out dihasilkan oleh `next build` (output: 'export').
//
//go:embed all:frontend/out
var assets embed.FS

func main() {
	cfg, err := os.UserConfigDir()
	if err != nil {
		log.Fatal(err)
	}
	a, err := app.Open(filepath.Join(cfg, "RekapJersey", "rekapjersey.db"))
	if err != nil {
		log.Fatal(err)
	}

	err = wails.Run(&options.App{
		Title:       "RekapJersey",
		Width:       1200,
		Height:      800,
		MinWidth:    960,
		MinHeight:   640,
		AssetServer: &assetserver.Options{Assets: assets},
		OnStartup:   a.Startup,
		OnShutdown:  a.Shutdown,
		Bind:        []interface{}{a},
	})
	if err != nil {
		log.Fatal(err)
	}
}
