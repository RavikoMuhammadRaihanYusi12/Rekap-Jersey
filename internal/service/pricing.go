package service

var (
	sleeves = []string{"PANJANG", "PENDEK", "TANPA"}
	collars = []string{"BIASA", "POLO", "KARET"}
)

// surcharge adalah tambahan harga per item: lengan panjang +5.000, kerah polo +5.000, kerah karet +10.000.
// Lengan pendek, tanpa lengan, dan kerah biasa tidak menambah.
func surcharge(sleeve, collar string) int64 {
	var s int64
	if sleeve == "PANJANG" {
		s += 5000
	}
	switch collar {
	case "POLO":
		s += 5000
	case "KARET":
		s += 10000
	}
	return s
}

func unitPriceOf(it Item) int64 { return it.UnitPrice + surcharge(it.Sleeve, it.Collar) }

// lineTotalOf hanya menghitung qty. Bonus gratis dan tidak masuk tagihan.
func lineTotalOf(it Item) int64 { return it.Qty * unitPriceOf(it) }

// normalizeItems mengisi default untuk item yang tidak menyebut lengan atau kerah.
func normalizeItems(items []Item) []Item {
	out := make([]Item, len(items))
	for i, it := range items {
		if it.Sleeve == "" {
			it.Sleeve = "PENDEK"
		}
		if it.Collar == "" {
			it.Collar = "BIASA"
		}
		out[i] = it
	}
	return out
}
