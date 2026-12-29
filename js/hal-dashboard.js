/* =====================================================================
 * USEKREM One · hal-dashboard.js — dashboard UKS, SPM, CKG (Dinas & Puskesmas)
 * Seluruh filter dihitung di peramban dari data setahun: tidak ada panggilan server.
 * ===================================================================== */
'use strict';
var WARNA = ['#1E4D2B', '#C8F04E', '#5E9B4A', '#C9DCCB', '#E8893A', '#7FB3A6'];

/* ---------- komponen */
function kpi(l, v, k, i, kecil) { return '<div class="kartu kpi"><div class="kl"><span>' + e(l) + '</span><i>' + ik(i) + '</i></div><b' + (kecil ? ' class="kc"' : '') + '>' + v + '</b><small>' + k + '</small></div>'; }
function donat(seg, tengah, ket) {
  var tot = seg.reduce(function (s, x) { return s + x.v; }, 0), r = 80, kl = 2 * Math.PI * r, pos = 0, ada = seg.filter(function (x) { return x.v > 0; }), bulat = ada.length <= 2, jarak = ada.length < 2 ? 0 : bulat ? 28 : 3, sisa = kl - ada.length * jarak;
  var a = tot ? ada.map(function (x) { var p = x.v / tot * sisa, o = '<circle cx="110" cy="110" r="' + r + '" stroke="' + x.w + '" stroke-dasharray="' + Math.max(0.01, p) + ' ' + (kl - p) + '" stroke-dashoffset="' + (-pos - jarak / 2) + '"' + (x.pilih === false ? ' opacity=".55"' : '') + '><title>' + e(x.n) + ': ' + fmt(x.v) + '</title></circle>'; pos += p + jarak; return o; }).join('') : '';
  return '<div class="donat"><svg viewBox="0 0 220 220" role="img" aria-label="' + e(seg.map(function (x) { return x.n + ' ' + fmt(x.v); }).join(', ')) + '"><g transform="rotate(-90 110 110)" fill="none" stroke-width="26" stroke-linecap="' + (bulat ? 'round' : 'butt') + '"><circle cx="110" cy="110" r="80" stroke="#EDF4ED"/>' + a + '</g></svg><div><b>' + tengah + '</b><span>' + e(ket) + '</span></div></div>';
}
function daftarSeg(seg, tot, klik) { return '<div class="segm">' + seg.map(function (x, i) { var is = '<i style="background:' + x.w + '"></i><span>' + e(x.n) + (x.k ? '<small>' + e(x.k) + '</small>' : '') + '</span><b>' + fmt(x.v) + '<small>' + pct(S.persen(x.v, tot)) + '</small></b>'; return klik ? '<button type="button" data-a="seg" data-v="' + i + '" aria-pressed="' + (x.pilih === true) + '">' + is + '</button>' : '<div>' + is + '</div>'; }).join('') + '</div>'; }
function bilahDaftar(l, o) {     // l: [{n, p, t}] p = persen, t = teks kecil
  o = o || {}; if (!l.length) return kosong('Belum ada data pada periode ini');
  var maks = o.maks || 100; return '<ol class="bld' + (o.gulir ? ' gulir' : '') + '">' + l.map(function (x, i) { return '<li' + (x.aktif ? ' class="on"' : '') + '><div><span>' + (o.nomor ? (i + 1) + '. ' : '') + e(x.n) + '</span><b>' + (x.t ? '<small>' + x.t + '</small> ' : '') + pct(x.p) + '</b></div><div class="bl"><i style="width:' + Math.min(100, (x.p || 0) / maks * 100) + '%"></i></div></li>'; }).join('') + '</ol>';
}
function batang(l, rata) {       // bar vertikal per Puskesmas + garis rata-rata kabupaten
  if (!l.some(function (x) { return x.p !== null; })) return kosong('Belum ada data pada periode ini');
  var m = Math.max.apply(null, l.map(function (x) { return x.p || 0; }).concat([rata || 0])), at = m <= 10 ? 10 : m <= 25 ? 25 : m <= 50 ? 50 : Math.max(100, Math.ceil(m / 25) * 25);
  return '<div class="btg"><div class="btg-dlm"><div class="grid">' + [1, .75, .5, .25, 0].map(function (g) { return '<span style="bottom:' + g * 100 + '%"><em>' + _nf.format(Math.round(at * g * 10) / 10) + '%</em></span>'; }).join('') + (rata !== null ? '<u style="bottom:' + rata / at * 100 + '%"></u>' : '') + '</div><div class="bars">' + l.map(function (x) { return '<div class="' + (x.aktif ? 'on' : '') + '" title="' + e(x.n) + ': ' + pct(x.p) + (x.t ? ' (' + x.t + ')' : '') + '"><i style="height:' + (x.p || 0) / at * 100 + '%"><b>' + (x.p === null ? '' : _nf.format(Math.round(x.p * 10) / 10)) + '</b></i><span>' + e(x.n) + '</span></div>'; }).join('') + '</div></div></div>';
}
function kartu(judul, sub, isi, k, kanan) { return '<section class="kartu ' + (k || '') + '"><div class="kj"><div><h2>' + e(judul) + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (kanan || '') + '</div>' + isi + '</section>'; }
function legendaRata(v) { return '<span class="rata"><u></u>Rata-rata kabupaten (' + pct(v) + ')</span>'; }
function pilData(g) { return !g._n ? '<span class="pil bd">Belum ada laporan</span>' : g._belum ? '<span class="pil mv" title="' + g._belum + ' dari ' + g._n + ' laporan belum diverifikasi">Sementara · ' + g._belum + ' belum diverifikasi</span>' : '<span class="pil tv">Terverifikasi</span>'; }

/* ---------- sumber data: sama bentuknya untuk Dinas dan Puskesmas */
function muatDash(ms) { return dinas() ? ms.map(function (m) { return ['dash.data', { tahun: ST.tahun, modul: m }]; }) : [['pkm.data', { tahun: ST.tahun }]]; }
function bentukDash(ms, arg) {
  if (dinas()) return ms.map(function (m, i) { return arg[i]; });
  var d = arg[0], id = Sesi.me.pkm, lp = d.lap.map(function (x) { return { pkm: id, bulan: x.bulan, modul: x.modul, jenjang: x.jenjang, status: x.status, data: x.data }; });
  return ms.map(function (m) { var s = {}; s[id] = d.sas[m]; return { r: S.susunDash(m, lp), s: s }; });
}
function subJudul(n) { var id = dinas() ? ST.d.pkm : Sesi.me.pkm; return 'Ringkasan ' + n + ' · ' + e(id ? 'Puskesmas ' + namaPkm(id) : 'Seluruh Kabupaten') + ' · ' + e(S.namaPeriode(ST.per, ST.tahun)); }
function pilihPkm() { return dinas() ? pilih('dpkm', [{ v: '', t: 'Semua Puskesmas' }].concat(pkmAktif().map(function (p) { return { v: p.id, t: 'Puskesmas ' + p.n }; })), ST.d.pkm, 'Puskesmas', 'putih') : ''; }
function idsDash() { return dinas() ? (ST.d.pkm ? [ST.d.pkm] : BOOT.pkm.map(function (p) { return p.id; })) : [Sesi.me.pkm]; }
var UbahDash = { dpkm: function (v) { ST.d.pkm = v; Router.gambar(true); } };
var AksiDash = {
  seg: function (el) { ST.d.seg = +el.dataset.v; Router.gambar(true); }, kat: function (el) { ST.d.kat = el.dataset.v; ST.d.seg = 0; Router.gambar(true); },
  jen: function (el) { ST.d.j = el.dataset.v === '' ? null : +el.dataset.v; Router.gambar(true); }, jal: function (el) { ST.d.jal = el.dataset.v; Router.gambar(true); }
};
function urut(l) { return l.filter(function (x) { return x.p !== null; }).sort(function (a, b) { return b.p - a.p; }); }
function perPkm(f) { return pkmAktif().map(function (p) { var x = f(p.id) || {}; return { n: p.n, id: p.id, p: x.p === undefined ? null : x.p, t: x.t || '', aktif: p.id === ST.d.pkm }; }); }
function kosongAgr(m) { return S.agregat(m, [], { dari: 1, sampai: 1 }); }

/* ================= UKS */
Halaman['dash-uks'] = {
  judul: 'Dashboard UKS', aksi: AksiDash, ubah: UbahDash, muat: function () { return muatDash(['UKS', 'SPM']); },
  html: function () {
    var D = bentukDash(['UKS', 'SPM'], arguments), d = D[0], w = S.rentang(ST.per), ids = idsDash(), one = ids.length === 1 ? ids[0] : null, j = ST.d.j, o = { dari: w.dari, sampai: w.sampai, j: j };
    var g = S.agregat('UKS', d.r, Object.assign({ pkm: one }, o)), sas = S.jumSasaran('UKS', d.s, ids, j), kat = S.KATEGORI.filter(function (k) { return k.id === ST.d.kat; })[0], ks = kat.seg.map(function (x) { return x[0]; }), si = Math.min(ST.d.seg, ks.length - 1), tot = S.jumlah(g, ks), gz = S.jumlah(g, S.GIZI);
    var seg = kat.seg.map(function (x, i) { return { n: x[1], v: g[x[0]], w: WARNA[i], pilih: i === si }; });
    var pp = S.agregat('UKS', d.r, Object.assign({ per: 'pkm' }, o)), kanan, cak = '', sp = S.agregat('SPM', D[1].r, { dari: 1, sampai: w.sampai, pkm: one }), st = S.JALUR.reduce(function (s, x) { return s + sp[x.id]; }, 0);
    if (dinas()) {
      var rk = urut(perPkm(function (id) { var x = pp[id]; if (!x) return; var t = S.jumlah(x, ks); return { p: S.persen(x[ks[si]], t), t: fmt(x[ks[si]]) }; })).slice(0, 8);
      kanan = kartu('Peringkat Puskesmas', e(kat.n + ' · ' + kat.seg[si][1]) + ' · 8 teratas', bilahDaftar(rk, { nomor: 1 }));
      var rt = S.persen(S.agregat('UKS', d.r, o).sis, S.jumSasaran('UKS', d.s, BOOT.pkm.map(function (p) { return p.id; }), j).sis);
      cak = kartu('Cakupan Peserta Didik Dijaring per Puskesmas', 'Persentase terhadap sasaran setahun masing-masing Puskesmas', batang(perPkm(function (id) { var s = S.jumSasaran('UKS', d.s, [id], j).sis, x = (pp[id] || {}).sis || 0; return { p: S.persen(x, s), t: fmt(x) + ' dari ' + fmt(s) }; }), rt), 'dua', legendaRata(rt));
    } else {
      var pj = S.agregat('UKS', d.r, { dari: w.dari, sampai: w.sampai, per: 'jenjang' });
      kanan = kartu('Rincian per Jenjang', 'Peserta didik dijaring terhadap sasaran setahun', bilahDaftar(S.JENJANG.map(function (x, i) { var s = S.jumSasaran('UKS', d.s, ids, i).sis, v = (pj[i] || {}).sis || 0; return { n: x.n, p: S.persen(v, s), t: fmt(v) + ' / ' + fmt(s) }; })) + '<div class="kaki-k"><span>Total sasaran</span><b>' + fmt(S.jumSasaran('UKS', d.s, ids, null).sis) + ' peserta didik</b></div>');
    }
    return kepala('Dashboard UKS', subJudul('UKS') + ' ' + pilData(g), pilihPeriode()) +
      '<div class="saring">' + chip('jen', [{ v: '', t: 'Semua Jenjang' }].concat(S.JENJANG.map(function (x, i) { return { v: i, t: x.n }; })), j === null ? '' : j) + pilihPkm() + '</div>' +
      '<div class="kpi4">' + kpi('Sekolah Dijaring', pct(S.persen(g.sek, sas.sek)), fmt(g.sek) + ' dari ' + fmt(sas.sek) + ' sekolah', 'school') + kpi('Peserta Didik Dijaring', fmt(g.sis), pct(S.persen(g.sis, sas.sis)) + ' dari ' + fmt(sas.sis) + ' sasaran', 'groups') + kpi('Status Gizi Normal', pct(S.persen(g.gN, gz)), fmt(g.gN) + ' dari ' + fmt(gz) + ' diperiksa', 'monitor_heart') + kpi('Risiko Stunting (TB/U)', pct(S.persen(g.tbu, gz)), fmt(g.tbu) + ' dari ' + fmt(gz) + ' diperiksa', 'height') + '</div>' +
      '<div class="saring">' + chip('kat', S.KATEGORI.map(function (k) { return { v: k.id, t: k.n }; }), ST.d.kat) + '</div>' +
      '<div class="g3">' + kartu('Distribusi ' + kat.n, 'Total diperiksa: ' + fmt(tot) + ' peserta didik', '<div class="dn">' + donat(seg, pct(S.persen(seg[si].v, tot)), seg[si].n) + daftarSeg(seg, tot, true) + '</div>', 'dua') + kanan +
      cak + kartu('Pelayanan Usia Dasar (SPM) · Total ' + fmt(st), 'Per jalur, ' + S.namaKum(w.sampai) + ' ' + ST.tahun, bilahDaftar(S.JALUR.map(function (x) { return { n: x.n, p: S.persen(sp[x.id], st), t: fmt(sp[x.id]) }; })), dinas() ? '' : 'penuh') + '</div>';
  }
};

/* ================= SPM: sasaran hanya tahunan, persentase selalu kumulatif sampai akhir periode */
Halaman['dash-spm'] = {
  judul: 'Dashboard SPM', aksi: AksiDash, ubah: UbahDash, muat: function () { return muatDash(['SPM']); },
  html: function () {
    var d = bentukDash(['SPM'], arguments)[0], w = S.rentang(ST.per), ids = idsDash(), one = ids.length === 1 ? ids[0] : null, jl = ST.d.jal, js = jl ? [jl] : S.JALUR.map(function (x) { return x.id; });
    var g = S.agregat('SPM', d.r, { dari: 1, sampai: w.sampai, pkm: one }), gp = S.agregat('SPM', d.r, { dari: w.dari, sampai: w.sampai, pkm: one }), sj = S.jumSasaran('SPM', d.s, ids).jal, sas = S.jumlah(sj, js), v = S.jumlah(g, js), semua = S.jumlah(g, S.JALUR.map(function (x) { return x.id; }));
    var seg = S.JALUR.map(function (x, i) { return { n: x.n, v: g[x.id], w: WARNA[i], pilih: jl ? x.id === jl : undefined }; }), pp = S.agregat('SPM', d.r, { dari: 1, sampai: w.sampai, per: 'pkm' }), kum = S.namaKum(w.sampai) + ' ' + ST.tahun, isi;
    var nl = jl ? S.JALUR.filter(function (x) { return x.id === jl; })[0].p : 'Semua jalur';
    if (dinas()) {
      var l = perPkm(function (id) { var s = S.jumlah(S.jumSasaran('SPM', d.s, [id]).jal, js), x = S.jumlah(pp[id], js); return { p: S.persen(x, s), t: fmt(x) + ' / ' + fmt(s) }; }), rt = S.persen(S.jumlah(S.agregat('SPM', d.r, { dari: 1, sampai: w.sampai }), js), S.jumlah(S.jumSasaran('SPM', d.s, BOOT.pkm.map(function (p) { return p.id; })).jal, js));
      isi = kartu('Peringkat Puskesmas', 'Persentase layanan · ' + e(nl) + ' · 8 teratas', bilahDaftar(urut(l).slice(0, 8).map(function (x) { return { n: x.n, p: x.p, aktif: x.aktif }; }), { nomor: 1 })) + kartu('Cakupan Layanan SPM per Puskesmas', 'Persentase terhadap sasaran setahun', batang(l, rt), 'dua', legendaRata(rt)) + kartu('Persentase Layanan per Puskesmas', 'Layanan / sasaran', bilahDaftar(l, { gulir: 1 }));
    } else {
      var pb = []; for (var b = 1; b <= w.sampai; b++) { var y = S.jumlah(S.agregat('SPM', d.r, { dari: 1, sampai: b }), js); pb.unshift({ n: S.BULAN[b - 1], p: S.persen(y, sas), t: fmt(y) }); }
      isi = kartu('Rincian per Jalur', 'Pelayanan terhadap sasaran setahun', bilahDaftar(S.JALUR.map(function (x) { return { n: x.n, p: S.persen(g[x.id], sj[x.id]), t: fmt(g[x.id]) + ' / ' + fmt(sj[x.id] || 0) }; }))) + kartu('Persentase Layanan Bulanan', 'Progres kumulatif terhadap sasaran setahun · ' + e(nl), '<div class="kol2">' + bilahDaftar(pb) + '</div>', 'penuh');
    }
    return kepala('Dashboard SPM', subJudul('SPM') + ' ' + pilData(g), pilihPeriode()) + '<div class="saring">' + chip('jal', [{ v: '', t: 'Semua Jalur' }].concat(S.JALUR.map(function (x) { return { v: x.id, t: x.p }; })), jl) + pilihPkm() + '</div>' +
      '<div class="kpi4">' + kpi('Jumlah Layanan', pct(S.persen(v, sas)), fmt(v) + ' dari ' + fmt(sas) + ' sasaran', 'percent') + kpi('Total Pelayanan', fmt(v), 'Kumulatif ' + kum + ' · periode ini ' + fmt(S.jumlah(gp, js)), 'medical_services') + kpi('Sasaran SPM', fmt(sas), 'Sasaran setahun ' + ST.tahun, 'groups') + kpi('Sisa Sasaran', fmt(Math.max(0, sas - v)), v > sas && sas ? 'Melebihi sasaran ' + fmt(v - sas) : 'Belum terlayani s.d. ' + S.BULAN[w.sampai - 1], 'pending_actions') + '</div>' +
      '<div class="g3">' + kartu('Distribusi Pelayanan per Jalur SPM', 'Total ' + fmt(semua) + ' pelayanan, ' + kum, '<div class="dn">' + donat(seg, fmt(jl ? g[jl] : semua), jl ? nl : 'pelayanan') + daftarSeg(seg, semua) + '</div>', 'dua') + isi + '</div>';
  }
};

/* ================= CKG */
Halaman['dash-ckg'] = {
  judul: 'Dashboard CKG', aksi: AksiDash, ubah: UbahDash, muat: function () { return muatDash(['CKG']); },
  html: function () {
    var d = bentukDash(['CKG'], arguments)[0], w = S.rentang(ST.per), ids = idsDash(), one = ids.length === 1 ? ids[0] : null, sas = S.jumSasaran('CKG', d.s, ids), g = S.agregat('CKG', d.r, { dari: 1, sampai: w.sampai, pkm: one }), gp = S.agregat('CKG', d.r, { dari: w.dari, sampai: w.sampai, pkm: one }), sp = S.jumBulan(sas.b, w.dari, w.sampai);
    var np = S.namaPeriode(ST.per, ST.tahun), ns = ST.per.j === 'B' ? 'Bulan Ini' : ST.per.j === 'T' ? 'Triwulan Ini' : 'Tahun Ini', sisa = Math.max(0, sas.th - g.lay), seg = [{ n: 'Layanan Kumulatif', v: g.lay, w: WARNA[0], k: S.namaKum(w.sampai) + ' ' + ST.tahun }, { n: 'Sisa Sasaran Tahunan', v: sisa, w: WARNA[3], k: 'Belum terlayani' }], isi;
    if (dinas()) {
      var pp = S.agregat('CKG', d.r, { dari: 1, sampai: w.sampai, per: 'pkm' }), pq = S.agregat('CKG', d.r, { dari: w.dari, sampai: w.sampai, per: 'pkm' });
      var l = perPkm(function (id) { var s = S.jumSasaran('CKG', d.s, [id]).th, x = (pp[id] || {}).lay || 0; return { p: S.persen(x, s), t: fmt(x) + ' dari ' + fmt(s) }; }), rt = S.persen(S.agregat('CKG', d.r, { dari: 1, sampai: w.sampai }).lay, S.jumSasaran('CKG', d.s, BOOT.pkm.map(function (p) { return p.id; })).th);
      isi = kartu('Peringkat Puskesmas', 'Persentase kumulatif · 8 teratas', bilahDaftar(urut(l).slice(0, 8).map(function (x) { return { n: x.n, p: x.p, aktif: x.aktif }; }), { nomor: 1 })) + kartu('Cakupan Layanan CKG per Puskesmas', 'Persentase kumulatif terhadap sasaran setahun', batang(l, rt), 'dua', legendaRata(rt)) +
        kartu('Persentase Layanan ' + ns, e(np) + ' terhadap sasaran periode', bilahDaftar(perPkm(function (id) { var s = S.jumBulan(S.jumSasaran('CKG', d.s, [id]).b, w.dari, w.sampai), x = (pq[id] || {}).lay || 0; return { p: S.persen(x, s), t: fmt(x) + ' / ' + fmt(s) }; }), { gulir: 1 }));
    } else {
      var pb = [], ab = S.agregat('CKG', d.r, { dari: 1, sampai: 12, per: 'bulan' }); for (var b = w.sampai; b >= 1; b--) { var y = (ab[b] || {}).lay || 0; pb.push({ n: S.BULAN[b - 1] + ' ' + ST.tahun, p: S.persen(y, sas.b[b - 1]), t: fmt(y) }); }
      var pc = S.persen(gp.lay, sp);
      isi = kartu('Rincian Capaian Bulanan', 'Layanan terhadap sasaran bulan masing-masing', bilahDaftar(pb, { gulir: pb.length > 7 })) + kartu('Persentase Layanan ' + ns + ' (' + np + ')', 'Realisasi layanan terhadap sasaran periode', '<div class="tiga"><div><span>Sasaran ' + ns + '</span><b>' + fmt(sp) + '</b></div><div><span>Layanan Terealisasi</span><b>' + fmt(gp.lay) + '</b></div><div class="kol"><div><span>Progres Capaian</span><b class="kc">' + pct(pc) + '</b></div><div class="bl"><i style="width:' + Math.min(100, pc || 0) + '%"></i></div></div></div>', 'penuh', '<span class="pil tv">Capaian: ' + pct(pc) + '</span>');
    }
    return kepala('Dashboard CKG', subJudul('CKG') + ' ' + pilData(g), pilihPeriode()) + (dinas() ? '<div class="saring">' + pilihPkm() + '</div>' : '') +
      '<div class="kpi4">' + kpi('Sasaran Tahunan', fmt(sas.th), 'Sasaran tahun ' + ST.tahun, 'groups') + kpi('Sasaran ' + ns, fmt(sp), 'Sasaran ' + np, 'calendar_month') + kpi('Jumlah Layanan Kumulatif', fmt(g.lay), S.namaKum(w.sampai) + ' ' + ST.tahun, 'medical_services') + kpi('Persentase Kumulatif', pct(S.persen(g.lay, sas.th)), fmt(g.lay) + ' dari ' + fmt(sas.th) + ' sasaran', 'trending_up') + '</div>' +
      '<div class="g3">' + kartu('Distribusi Layanan & Sisa Sasaran Tahunan', 'Perbandingan capaian kumulatif terhadap sasaran ' + ST.tahun, '<div class="dn">' + donat(seg, pct(S.persen(g.lay, sas.th)), 'Tercapai') + daftarSeg(seg, sas.th) + '</div>', 'dua') + isi + '</div>';
  }
};
