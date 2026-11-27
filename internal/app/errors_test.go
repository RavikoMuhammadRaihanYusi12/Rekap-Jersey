package app

import (
	"errors"
	"strings"
	"testing"

	"rekapjersey/internal/service"
)

func TestToAPIError(t *testing.T) {
	cases := map[string]error{
		"VALIDATION_ERROR":   service.FieldErrors{"customer": "wajib"},
		"NOT_FOUND":          service.ErrNotFound,
		"INVALID_TRANSITION": service.ErrInvalidTransition,
		"OVERPAYMENT":        service.ErrOverpayment,
	}
	for code, in := range cases {
		var ae *apiError
		if !errors.As(toAPIError(in), &ae) || ae.Code != code {
			t.Errorf("%v: kode %v, want %s", in, ae, code)
		}
	}

	// error tak dikenal jadi INTERNAL; teks mentahnya tidak sampai ke pengguna
	var ae *apiError
	if !errors.As(toAPIError(errors.New("sql rahasia gagal")), &ae) || ae.Code != "INTERNAL" {
		t.Fatalf("error tak dikenal: %+v", ae)
	}
	if strings.Contains(ae.Message, "rahasia") {
		t.Errorf("pesan mentah bocor: %q", ae.Message)
	}
}
