$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:8080'
$s = $null
Invoke-RestMethod "$base/api/auth/login" -Method Post -Body '{"username":"admin","password":"YangiParol2026!"}' -ContentType 'application/json' -SessionVariable s | Out-Null

$M = 'https://mes.premier-electrotech.uz'
$W = 'https://wms.premier-electrotech.uz'
$C = 'https://crm.premier-electrotech.uz'
$O = 'https://odoo.premier-electrotech.uz'
$HDR = 'Authorization: Bearer <token>; Content-Type: application/json'

function Find-System($name) {
  $all = Invoke-RestMethod "$base/api/systems" -WebSession $s
  $x = @($all | Where-Object { $_.name -eq $name }) | Select-Object -First 1
  if ($x) { return [int]$x.id }
  return $null
}
function New-System($name, $color, $desc) {
  $id = Find-System $name
  if ($id) { return $id }
  return [int](Invoke-RestMethod "$base/api/systems" -Method Post -Body (@{ name = $name; kind = 'system'; color = $color; description = $desc } | ConvertTo-Json) -ContentType 'application/json' -WebSession $s).id
}
$map = @{}
function Find-Store($sysId, $name) {
  $all = Invoke-RestMethod "$base/api/stores?system_id=$sysId" -WebSession $s
  $x = @($all | Where-Object { $_.name -eq $name }) | Select-Object -First 1
  if ($x) { return [int]$x.id }
  return $null
}
function New-Store($sysId, $sysKey, $name, $kind, $ref, $desc) {
  $id = Find-Store $sysId $name
  if (-not $id) {
    try {
      $id = [int](Invoke-RestMethod "$base/api/stores" -Method Post -Body (@{ system_id = $sysId; name = $name; kind = $kind; ref = $ref; description = $desc } | ConvertTo-Json) -ContentType 'application/json' -WebSession $s).id
    } catch {
      throw "New-Store FAIL sys=$sysId name='$name': $($_.ErrorDetails.Message)"
    }
  }
  $map["$sysKey|$name"] = $id
  return $id
}
function Conn($fk, $tk, $label, $method, $url, $body, $resp, $sched, $desc) {
  # dedup: shu juftlik + nom allaqachon bo'lsa o'tkazib yuborish
  $ex = @($script:allConns | Where-Object { $_.from_store_id -eq $map[$fk] -and $_.to_store_id -eq $map[$tk] -and $_.label -eq $label }) | Select-Object -First 1
  if ($ex) { return }
  $b = @{
    from_system_id = $sysIds[$fk.Substring(0, $fk.IndexOf('|'))]
    to_system_id   = $sysIds[$tk.Substring(0, $tk.IndexOf('|'))]
    from_store_id  = $map[$fk]
    to_store_id    = $map[$tk]
    label = $label; direction = 'one-way'; protocol = 'REST (HTTP)'; format = 'JSON'
    schedule = $sched; transform = ''; description = $desc
    api_url = $url; auth_note = 'Bearer Token'; api_method = $method; api_headers = $HDR
    api_body = ($body | ConvertTo-Json -Compress -Depth 6)
    api_response_fields = ($resp | ConvertTo-Json -Compress -Depth 4)
  }
  Invoke-RestMethod "$base/api/connections" -Method Post -Body ($b | ConvertTo-Json -Depth 8) -ContentType 'application/json' -WebSession $s | Out-Null
  $script:allConns = Invoke-RestMethod "$base/api/connections" -WebSession $s
}

# ---------- Tizimlar ----------
$sysIds = @{}
$sysIds['zavod'] = New-System 'Zavod' '#f87171' 'Ishlab chiqarish boshqaruvi (MES): reja, buyurtma, sifat, ta''mirlash'
$sysIds['ombor'] = New-System 'Ombor' '#34d399' 'Ombor boshqaruvi (WMS): kirim, chiqim, inventarizatsiya, transport'
$sysIds['sotuv'] = New-System 'Sotuv' '#818cf8' 'Sotuv boshqaruvi (CRM): buyurtma, hisob-faktura, to''lov, chegirmalar'
$sysIds['odoo']  = New-System 'Odoo' '#8b5cf6' 'Markaziy ERP: master-ma''lumotlar, moliya, ishlab chiqarish, hisobotlar'
$script:allConns = Invoke-RestMethod "$base/api/connections" -WebSession $s

# ---------- Zavod bloklari ----------
New-Store $sysIds['zavod'] 'zavod' 'Ishlab chiqarish rejasi'   'model' 'mrp.plan'       'Oylik/choraklik ishlab chiqarish rejasi'
New-Store $sysIds['zavod'] 'zavod' 'Ishlab chiqarish buyurtmalari' 'model' 'mrp.order'  'Anglatilgan ishlab chiqarish buyurtmalari'
New-Store $sysIds['zavod'] 'zavod' 'Xomashyo ombori'           'model' 'raw.stock'      'Xomashyo va materiallar qoldig''i'
New-Store $sysIds['zavod'] 'zavod' 'Stanoklar / ustaxonalar'   'model' 'workcenter'     'Stand OKlari va yuklamasi'
New-Store $sysIds['zavod'] 'zavod' 'Sifat nazorati'            'model' 'qc.check'       'Mahsulot sifat tekshiruvlari'
New-Store $sysIds['zavod'] 'zavod' 'Yig''ish liniyasi'         'model' 'assembly.line'  'Yig''ish liniyalari holati'
New-Store $sysIds['zavod'] 'zavod' 'Tayyor mahsulot'           'model' 'finished.goods' 'Yakunlangan mahsulot qoldig''i'
New-Store $sysIds['zavod'] 'zavod' 'Texnologik kartalar'       'model' 'routing.bom'    'BOM va texnologik yo''nalishlar'
New-Store $sysIds['zavod'] 'zavod' 'Uskuna ta''mirlash'        'model' 'maintenance'    'Uskunalar texnik xizmati'

# ---------- Ombor bloklari ----------
New-Store $sysIds['ombor'] 'ombor' 'Kirim'              'model' 'inbound'    'Ta''minotchilardan kirim'
New-Store $sysIds['ombor'] 'ombor' 'Chiqim'             'model' 'outbound'   'Mijozlarga chiqarish'
New-Store $sysIds['ombor'] 'ombor' 'Joylashuv boshqaruvi' 'model' 'location' 'Stend/Joylashuv sxemasi'
New-Store $sysIds['ombor'] 'ombor' 'Inventarizatsiya'   'model' 'stocktake'  'Faktik qoldiq tekshiruvi'
New-Store $sysIds['ombor'] 'ombor' 'Paketlash'          'model' 'packing'    'Buyurtma paketlash'
New-Store $sysIds['ombor'] 'ombor' 'Yuk transporti'     'model' 'delivery'   'Yetkazib berish reyslari'
New-Store $sysIds['ombor'] 'ombor' 'Qaytishlar'         'model' 'returns'    'Mijoz qaytishlari'
New-Store $sysIds['ombor'] 'ombor' 'Hamkorlar'          'model' 'carriers'   'Tashuvchi va ta''minotchilar'

# ---------- Sotuv bloklari ----------
New-Store $sysIds['sotuv'] 'sotuv' 'Mijozlar'        'model' 'crm.customer'   'CRM mijozlar bazasi'
New-Store $sysIds['sotuv'] 'sotuv' 'Narxlar'         'model' 'pricelist'      'Narxlar va chegirma guruhlari'
New-Store $sysIds['sotuv'] 'sotuv' 'Sotuv buyurtmalari' 'model' 'sale.order'  'Sotuv buyurtmalari'
New-Store $sysIds['sotuv'] 'sotuv' 'Hisob-fakturalar' 'model' 'invoice'       'Hisob-fakturalar'
New-Store $sysIds['sotuv'] 'sotuv' 'To''lovlar'      'model' 'payment'        'To''lovlar va mablag'' harakati'
New-Store $sysIds['sotuv'] 'sotuv' 'Chegirmalar'     'model' 'promo'          'Aksiyalar va promo-kodlar'
New-Store $sysIds['sotuv'] 'sotuv' 'Sotuv analitikasi' 'model' 'sales.analytics' 'Savdo ko''rsatkichlari'
New-Store $sysIds['sotuv'] 'sotuv' 'Vakillar'        'model' 'agents'         'Savdo vakillari'
New-Store $sysIds['sotuv'] 'sotuv' 'Reja-fakt'       'model' 'plan.fakt'      'Reja va fakt taqqoslash'

# ---------- Odoo bloklari ----------
New-Store $sysIds['odoo'] 'odoo' 'Mahsulotlar'          'model' 'product.product'  'Mahsulot master-ma''lumotlari'
New-Store $sysIds['odoo'] 'odoo' 'Mijozlar'             'model' 'res.partner'      'Mijozlar va hamkorlar'
New-Store $sysIds['odoo'] 'odoo' 'Sotuv buyurtmalari'   'model' 'sale.order'       'Sotuv buyurtmalari'
New-Store $sysIds['odoo'] 'odoo' 'Xarid buyurtmalari'   'model' 'purchase.order'   'Xarid buyurtmalari'
New-Store $sysIds['odoo'] 'odoo' 'Ombor harakatlari'    'model' 'stock.move'       'Ombor harakatlari'
New-Store $sysIds['odoo'] 'odoo' 'Moliya'               'model' 'account.move'     'Moliya hujjatlari'
New-Store $sysIds['odoo'] 'odoo' 'Ishlab chiqarish'     'model' 'mrp.production'   'Ishlab chiqarish buyurtmalari'
New-Store $sysIds['odoo'] 'odoo' 'Hisobotlar / BI'      'model' 'bi.dashboard'     'Umumiy hisobotlar'

# ---------- Zavod ichki ----------
Conn 'zavod|Ishlab chiqarish rejasi' 'zavod|Ishlab chiqarish buyurtmalari' 'Reja -> buyurtma' 'POST' "$M/api/mrp.order/create" @{ plan_id = 12; product_sku = 'PT-1001'; qty = 250; date = '2026-12-27' } @(@{ name = 'id'; note = 'Buyurtma ID' }, @{ name = 'state'; note = 'Holat' }) 'real-time' 'Reja asosida ishlab chiqarish buyurtmasi yaratiladi'
Conn 'zavod|Ishlab chiqarish buyurtmalari' 'zavod|Xomashyo ombori' 'Buyurtma -> xomashyo yechish' 'POST' "$M/api/raw.stock/consume" @{ order_id = 341; materials = @(@{ sku = 'ST-01'; qty = 12 }) } @(@{ name = 'left'; note = 'Qoldiq' }) 'real-time' 'Buyurtmaga xomashyo yechiladi'
Conn 'zavod|Texnologik kartalar' 'zavod|Yig''ish liniyasi' 'Karta -> liniya' 'POST' "$M/api/assembly.line/load" @{ routing_id = 7; order_id = 341; station = 'A-2' } @(@{ name = 'position'; note = 'Pozitsiya' }) 'real-time' 'Texnologik karta liniyaga yuklanadi'
Conn 'zavod|Ishlab chiqarish buyurtmalari' 'zavod|Stanoklar / ustaxonalar' 'Buyurtma -> stanok' 'POST' "$M/api/workcenter/dispatch" @{ order_id = 341; machine_id = 5 } @(@{ name = 'queue_pos'; note = 'Navbat o''rni' }) 'real-time' 'Buyurtma stanok navbatiga qo''yiladi'
Conn 'zavod|Xomashyo ombori' 'zavod|Yig''ish liniyasi' 'Material -> liniya' 'POST' "$M/api/assembly.line/feed" @{ line = 'A-2'; material_sku = 'ST-01'; qty = 12 } @(@{ name = 'fed'; note = 'Berildi' }) 'real-time' 'Liniyaga material beriladi'
Conn 'zavod|Yig''ish liniyasi' 'zavod|Sifat nazorati' 'Yig''ish -> sifat' 'POST' "$M/api/qc.check/create" @{ order_id = 341; batch = 'B-2211' } @(@{ name = 'check_id'; note = 'Tekshiruv ID' }) 'real-time' 'Yig''ilgan mahsulot sifat tekshruviga yuboriladi'
Conn 'zavod|Sifat nazorati' 'zavod|Tayyor mahsulot' 'Sifat OK -> tayyor mahsulot' 'POST' "$M/api/finished.goods/accept" @{ check_id = 88; qty = 240 } @(@{ name = 'accepted'; note = 'Qabul qilindi' }) 'real-time' 'Sifatdan o''tgan mahsulot tayyor mahsulotga o''tadi'
Conn 'zavod|Uskuna ta''mirlash' 'zavod|Stanoklar / ustaxonalar' 'Ta''mirlash -> stanok holati' 'POST' "$M/api/workcenter/status" @{ machine_id = 5; status = 'repair' } @(@{ name = 'ok'; note = 'OK' }) 'kunlik' 'Uskuna holati yangilanadi'

# ---------- Ombor ichki ----------
Conn 'ombor|Kirim' 'ombor|Joylashuv boshqaruvi' 'Kirim -> joylashuv' 'POST' "$W/api/location/assign" @{ inbound_id = 512; zone = 'A'; qty = 120 } @(@{ name = 'bin'; note = 'Stend raqami' }) 'real-time' 'Kirim mol joylashtiriladi'
Conn 'ombor|Joylashuv boshqaruvi' 'ombor|Inventarizatsiya' 'Joy -> inventarizatsiya' 'POST' "$W/api/stocktake/sync" @{ zone = 'A' } @(@{ name = 'diff_count'; note = 'Farq soni' }) 'kunlik' 'Joylar faktik qoldiq bilan solishtiriladi'
Conn 'ombor|Chiqim' 'ombor|Paketlash' 'Chiqim -> paketlash' 'POST' "$W/api/packing/create" @{ outbound_id = 77 } @(@{ name = 'pack_id'; note = 'Paket ID' }) 'real-time' 'Buyurtma paketlanadi'
Conn 'ombor|Paketlash' 'ombor|Yuk transporti' 'Paket -> transport' 'POST' "$W/api/delivery/plan" @{ pack_ids = @(901, 902); route = 'Toshkent' } @(@{ name = 'driver'; note = 'Haydovchi' }) 'real-time' 'Paketlar reysga joylanadi'
Conn 'ombor|Qaytishlar' 'ombor|Kirim' 'Qaytish -> kirim' 'POST' "$W/api/inbound/create" @{ reason = 'defect'; qty = 3 } @(@{ name = 'inbound_id'; note = 'ID' }) 'real-time' 'Qaytish mol qayta kirimga olinadi'

# ---------- Sotuv ichki ----------
Conn 'sotuv|Mijozlar' 'sotuv|Sotuv buyurtmalari' 'Mijoz -> buyurtma' 'POST' "$C/api/sale.order/create" @{ customer_id = 45; items = @(@{ sku = 'PT-1001'; qty = 5 }) } @(@{ name = 'order_id'; note = 'Buyurtma ID' }) 'real-time' 'Mijoz buyurtmasi yaratiladi'
Conn 'sotuv|Narxlar' 'sotuv|Sotuv buyurtmalari' 'Narx -> buyurtma' 'POST' "$C/api/pricelist/apply" @{ customer_id = 45; group = 'dealer' } @(@{ name = 'price'; note = 'Narx' }) 'real-time' 'Mijoz guruhiga qarab narx qo''llaniladi'
Conn 'sotuv|Sotuv buyurtmalari' 'sotuv|Hisob-fakturalar' 'Buyurtma -> hisob-faktura' 'POST' "$C/api/invoice/create" @{ order_id = 123 } @(@{ name = 'invoice_id'; note = 'Faktura ID' }) 'real-time' 'Buyurtmadan hisob-faktura'
Conn 'sotuv|Hisob-fakturalar' 'sotuv|To''lovlar' 'Faktura -> to''lov' 'POST' "$C/api/payment/register" @{ invoice_id = 55; amount = 12500000 } @(@{ name = 'paid'; note = 'To''landi' }) 'real-time' 'To''lov qayd etiladi'
Conn 'sotuv|To''lovlar' 'sotuv|Sotuv analitikasi' 'To''lov -> analitika' 'POST' "$C/api/sales.analytics/collect" @{ period = 'week' } @(@{ name = 'revenue'; note = 'Tushum' }) 'kunlik' 'Haftalik savdo hisoboti'
Conn 'sotuv|Chegirmalar' 'sotuv|Narxlar' 'Chegirma -> narx' 'POST' "$C/api/pricelist/discount" @{ promo_id = 9; percent = 10 } @(@{ name = 'ok'; note = 'OK' }) 'haftalik' 'Aksiya narxlarga ta''sir qiladi'
Conn 'sotuv|Vakillar' 'sotuv|Mijozlar' 'Vakil -> mijoz' 'POST' "$C/api/crm.customer/link" @{ agent_id = 3; customer_id = 45 } @(@{ name = 'linked'; note = 'Bog''landi' }) 'real-time' 'Mijoz vakilga biriktiriladi'
Conn 'sotuv|Reja-fakt' 'sotuv|Sotuv analitikasi' 'Reja-fakt -> analitika' 'POST' "$C/api/sales.analytics/compare" @{ month = '2026-12' } @(@{ name = 'delta'; note = 'Og''ish' }) 'kunlik' 'Reja va fakt taqqoslanadi'

# ---------- Odoo ichki ----------
Conn 'odoo|Mahsulotlar' 'odoo|Sotuv buyurtmalari' 'Mahsulot -> sotuv buyurtmasi' 'POST' "$O/api/sale.order/line/add" @{ product_id = 12; qty = 5 } @(@{ name = 'price'; note = 'Narx' }) 'real-time' 'Buyurtmaga mahsulot qo''shiladi'
Conn 'odoo|Mijozlar' 'odoo|Sotuv buyurtmalari' 'Mijoz -> sotuv buyurtmasi' 'POST' "$O/api/sale.order/create" @{ partner_id = 45 } @(@{ name = 'order_id'; note = 'ID' }) 'real-time' 'Mijoz uchun buyurtma'
Conn 'odoo|Sotuv buyurtmalari' 'odoo|Moliya' 'Buyurtma -> moliya' 'POST' "$O/api/account.move/create" @{ order_id = 123 } @(@{ name = 'move_id'; note = 'Hujjat ID' }) 'real-time' 'Buyurtmadan moliya hujjati'
Conn 'odoo|Xarid buyurtmalari' 'odoo|Ombor harakatlari' 'Xarid -> ombor harakati' 'POST' "$O/api/stock.move/create" @{ po_id = 88 } @(@{ name = 'move_id'; note = 'ID' }) 'real-time' 'Xarid asosida kirim harakati'
Conn 'odoo|Ombor harakatlari' 'odoo|Moliya' 'Harakat -> moliya' 'POST' "$O/api/account.move/valuation" @{ move_id = 900 } @(@{ name = 'amount'; note = 'Summa' }) 'kunlik' 'Ombor qoldig''i baholanadi'
Conn 'odoo|Mahsulotlar' 'odoo|Ishlab chiqarish' 'Mahsulot -> ishlab chiqarish' 'POST' "$O/api/mrp.production/create" @{ product_id = 12; qty = 250 } @(@{ name = 'mo_id'; note = 'MO ID' }) 'real-time' 'Mahsulot uchun ishlab chiqarish buyurtmasi'
Conn 'odoo|Moliya' 'odoo|Hisobotlar / BI' 'Moliya -> hisobotlar' 'POST' "$O/api/bi.dashboard/refresh" @{ period = 'day' } @(@{ name = 'ok'; note = 'OK' }) 'kunlik' 'Kunlik hisobot yangilanadi'

# ---------- Tizimlararo (hammasi Odoo'ga) ----------
Conn 'zavod|Tayyor mahsulot' 'odoo|Mahsulotlar' 'Tayyor mahsulot -> Odoo mahsulot master' 'POST' "$O/api/product/master/sync" @{ products = @(@{ sku = 'PT-1001'; name = 'Transformer 10kVA'; qty = 240; price = 4500000 }) } @(@{ name = 'synced'; note = 'Sinxronlandi' }) 'real-time' 'Zavod tayyor mahsulotni Odoo master-ma''lumotlariga yuboradi'
Conn 'zavod|Ishlab chiqarish buyurtmalari' 'odoo|Ishlab chiqarish' 'Zavod buyurtmalari -> Odoo MO' 'POST' "$O/api/mrp.production/sync" @{ orders = @(@{ order_id = 341; sku = 'PT-1001'; qty = 250; state = 'done' }) } @(@{ name = 'synced'; note = 'Sinxronlandi' }) 'real-time' 'Ishlab chiqarish natijalari Odoo''ga yuboriladi'
Conn 'zavod|Sifat nazorati' 'odoo|Ombor harakatlari' 'Sifat -> Odoo harakat' 'POST' "$O/api/stock.move/quality" @{ check_id = 88; result = 'ok'; qty = 240 } @(@{ name = 'ok'; note = 'OK' }) 'real-time' 'Sifat natijasi Odoo ombor harakatiga tushadi'
Conn 'ombor|Kirim' 'odoo|Xarid buyurtmalari' 'Kirim -> Odoo xarid' 'POST' "$O/api/purchase.order/receive" @{ inbound_id = 512; lines = @(@{ sku = 'ST-01'; qty = 120 }) } @(@{ name = 'po_id'; note = 'Xarid ID' }) 'real-time' 'Ombor kirimlari Odoo xaridlarida qayd etiladi'
Conn 'ombor|Chiqim' 'odoo|Ombor harakatlari' 'Chiqim -> Odoo harakat' 'POST' "$O/api/stock.move/validate" @{ moves = @(@{ sku = 'PT-1001'; qty = 40; location = 'WH/Stock' }) } @(@{ name = 'validated'; note = 'Tasdiqlandi' }) 'real-time' 'Chiqimlar Odoo ombor harakatlariga o''tadi'
Conn 'ombor|Inventarizatsiya' 'odoo|Ombor harakatlari' 'Inventarizatsiya -> Odoo tuzatish' 'POST' "$O/api/stock.move/inventory" @{ zone = 'A'; lines = @(@{ sku = 'ST-01'; qty = 118 }) } @(@{ name = 'diff'; note = 'Farq' }) 'kunlik' 'Inventarizatsiya farqlari Odoo''da tuzatiladi'
Conn 'ombor|Qaytishlar' 'odoo|Ombor harakatlari' 'Qaytish -> Odoo harakat' 'POST' "$O/api/stock.move/return" @{ qty = 3; reason = 'defect' } @(@{ name = 'move_id'; note = 'ID' }) 'real-time' 'Qaytish mol Odoo''da qayta harakatga olinadi'
Conn 'sotuv|Mijozlar' 'odoo|Mijozlar' 'Mijozlar -> Odoo res.partner' 'POST' "$O/api/res.partner/import" @{ partners = @(@{ name = 'Alfa Trade'; phone = '+998901234567'; tin = '123456789' }) } @(@{ name = 'partner_id'; note = 'Partner ID' }) 'real-time' 'CRM mijozlari Odoo''ga ko''chiriladi'
Conn 'sotuv|Sotuv buyurtmalari' 'odoo|Sotuv buyurtmalari' 'Sotuv buyurtmalari -> Odoo' 'POST' "$O/api/sale.order/create" @{ orders = @(@{ name = 'SO-2026-0012'; partner_id = 45; total = 12500000 }) } @(@{ name = 'order_id'; note = 'ID' }) 'real-time' 'Sotuv buyurtmalari Odoo''da saqlanadi'
Conn 'sotuv|Hisob-fakturalar' 'odoo|Moliya' 'Fakturalar -> Odoo moliya' 'POST' "$O/api/account.move/create" @{ invoices = @(@{ number = 'INV-2026-331'; amount = 8000000 }) } @(@{ name = 'move_id'; note = 'ID' }) 'real-time' 'Hisob-fakturalar Odoo moliyasiga'
Conn 'sotuv|To''lovlar' 'odoo|Moliya' 'To''lovlar -> Odoo moliya' 'POST' "$O/api/account.move/post" @{ payments = @(@{ invoice_id = 55; amount = 12500000 }) } @(@{ name = 'posted'; note = 'Post qilindi' }) 'real-time' 'To''lovlar Odoo moliyasida tasdiqlanadi'
Conn 'sotuv|Narxlar' 'odoo|Mahsulotlar' 'Narxlar -> Odoo mahsulot narxi' 'POST' "$O/api/product.pricelist/update" @{ sku = 'PT-1001'; price = 4500000; group = 'dealer' } @(@{ name = 'ok'; note = 'OK' }) 'kunlik' 'Narxlar Odoo mahsulotlariga sinxronlanadi'

# ---------- Field darajasi (Zavod misoli: Modellar.type <- Types, Modellar.components <- Components) ----------
New-Store $sysIds['zavod'] 'zavod' 'Modellar' 'model' 'product.model' 'Mahsulot modellari: id, serial, netto, brutto, type, components'
New-Store $sysIds['zavod'] 'zavod' 'Types' 'model' 'product.types' 'Model turlari: import / local / production'
New-Store $sysIds['zavod'] 'zavod' 'Components' 'model' 'product.components' 'Komponentlar royxati'
$typesId = $map['zavod|Types']
$compId = $map['zavod|Components']
Invoke-RestMethod "$base/api/stores/$typesId" -Method Put -Body (@{ name = 'Types'; kind = 'model'; ref = 'product.types'; description = 'Model turlari'; key_fields = @(@{ name = 'value'; note = 'import / local / production' }) } | ConvertTo-Json -Depth 5) -ContentType 'application/json' -WebSession $s | Out-Null
Invoke-RestMethod "$base/api/stores/$compId" -Method Put -Body (@{ name = 'Components'; kind = 'model'; ref = 'product.components'; description = 'Komponentlar'; key_fields = @(@{ name = 'name'; note = 'Komponent nomi' }) } | ConvertTo-Json -Depth 5) -ContentType 'application/json' -WebSession $s | Out-Null
$modId = $map['zavod|Modellar']
$kfMod = @(
  @{ name = 'id'; note = 'Model identifikatori' },
  @{ name = 'serial'; note = 'Seriya raqami' },
  @{ name = 'netto'; note = 'Netto vazn (kg)' },
  @{ name = 'brutto'; note = 'Brutto vazn (kg)' },
  @{ name = 'type'; note = 'Model turi (manba: Types)'; source_store = $typesId; source_field = 'value' },
  @{ name = 'components'; note = 'Komponentlar (manba: Components)'; source_store = $compId; source_field = 'name' }
)
Invoke-RestMethod "$base/api/stores/$modId" -Method Put -Body (@{ name = 'Modellar'; kind = 'model'; ref = 'product.model'; description = 'Mahsulot modellari'; key_fields = $kfMod } | ConvertTo-Json -Depth 6) -ContentType 'application/json' -WebSession $s | Out-Null

# ---------- Natija ----------
$sys = Invoke-RestMethod "$base/api/systems" -WebSession $s
$st = Invoke-RestMethod "$base/api/stores" -WebSession $s
$cn = Invoke-RestMethod "$base/api/connections" -WebSession $s
"TIZIMLAR: $($sys.Count) | BLOKLAR: $($st.Count) | BOG'LIQLIKLAR: $($cn.Count)"
$sys | ForEach-Object { $n = ($st | Where-Object system_id -eq $_.id).Count; "  $($_.name): $n blok" }
