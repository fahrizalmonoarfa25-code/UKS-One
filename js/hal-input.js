/* =====================================================================
 * USEKREM One · hal-input.js — formulir laporan bulanan Puskesmas
 * Isian disimpan otomatis sebagai draf 1,5 detik setelah berhenti mengetik.
 * Nilai yang diisi adalah nilai bulan itu saja; kumulatif dihitung sistem.
 * ===================================================================== */
'use strict';
var SEMUA_ST = { TV: 1, MV: 1, PP: 1, DR: 1 };

/* ---------- penyimpan formulir: tetap hidup saat pindah menu, dan pulih setelah F5 */
var Form = {
  f: {},
  ambil: function (d, modul, jenjang, bulan) {
    var id = S.idLaporan(Sesi.me.pkm, ST.tahun, modul, jenjang, bulan), srv = d.lap.filter(function (x) { return x.id === id; })[0], x = this.f[id];
    if (!x || (!x.kotor && !x.kirim && srv && srv.rev !== x.rev)) x = this.f[id] = { id: id, modul: modul, jenjang: jenjang, bulan: bulan, tahun: ST.tahun, data: srv ? salin(srv.data) : {}, rev: srv ? srv.rev : 0, status: srv ? srv.status : 'BD', disimpan: srv ? srv.disimpan : '', catatan: srv ? srv.catatan : '', galat: {} };
    return x;
  },
  kunci: function (x) {              // alasan formulir tidak dapat diubah, atau ''
    if (x.status === 'MV') return 'Laporan sudah dikirim dan menunggu verifikasi Dinas Kesehatan.'; if (x.status === 'TV') return 'Laporan sudah terverifikasi. Hubungi Admin Dinas bila perlu dibuka kembali.';
    var p = periode(x.tahun, x.bulan); if (!p || p.s !== 'Buka') return 'Periode ' + S.BULAN[x.bulan - 1] + ' ' + x.tahun + ' belum dibuka atau sudah ditutup oleh Dinas Kesehatan.';
    if (x.modul !== 'ANS' && !BOOT.set.modul[x.modul]) return 'Modul ini sedang dinonaktifkan oleh Dinas Kesehatan.'; return '';
  },
  set: function (x, k, v) { if (x.modul === 'ANG') { var p = k.split('.'); x.data[p[0]] = x.data[p[0]] || {}; x.data[p[0]][p[1]] = v; } else x.data[k] = v; x.kotor = true; delete x.galat[k]; x.galat = Object.assign({}, S.bersihkan(x.modul, x.data).galat); this.jadwal(x); this.ingat(); },
  jadwal: function (x) { clearTimeout(x.t); var me = this; x.t = setTimeout(function () { me.simpan(x, true); }, 1500); },
  simpan: function (x, auto, kirim) {
    var me = this; clearTimeout(x.t);
    if (Object.keys(x.galat).length) { this.tanda(x); return Promise.reject(new ApiError('VALIDATION', 'Periksa isian yang ditandai.', x.galat)); }
    if (x.kirim) return x.kirim.then(function () { return x.kotor || kirim ? me.simpan(x, auto, kirim) : null; });
    var data = S.bersihkan(x.modul, x.data).data; x.kotor = false; x.gagal = ''; this.tanda(x);
    var p = T('laporan.simpan', { tahun: x.tahun, bulan: x.bulan, modul: x.modul, jenjang: x.jenjang, rev: x.rev, data: data, auto: auto ? 1 : 0, kirim: kirim ? 1 : 0 }, { diam: auto }).then(function (h) {
      x.kirim = null; x.rev = h.rev; x.status = h.status; x.disimpan = h.disimpan; tambalLap(x.tahun, h); me.ingat(); me.tanda(x); return h;
    }, function (er) {
      x.kirim = null; x.kotor = true; x.gagal = er.message; if (er.code === 'VALIDATION' && er.fields) x.galat = er.fields; me.ingat(); me.tanda(x);
      if (er.code === 'KONFLIK') tanya('Data lebih baru ditemukan', '<p>' + e(er.message) + ' Isian di layar ini akan diganti dengan data terbaru.</p>', 'Muat data terbaru', function () { Modal.tutup(); delete me.f[x.id]; me.ingat(); Data.usang(['pkm.data']); Router.gambar(true); });
      else if (er.code === 'JARINGAN' && auto) { x.t = setTimeout(function () { me.simpan(x, true).catch(function () { }); }, 15000); }
      throw er;
    }); x.kirim = p; if (auto) p.catch(function (er) { if (er.code !== 'JARINGAN' && er.code !== 'KONFLIK' && er.code !== 'VALIDATION') galatToast(er); }); return p;
  },
  adaKotor: function () { var f = this.f; return Object.keys(f).some(function (k) { return f[k].kotor || f[k].kirim; }); },
  tanda: function (x) {              // keterangan simpan & galat di layar, tanpa menggambar ulang
    var s = $('[data-simpan="' + x.id + '"]'); if (s) s.innerHTML = this.ket(x);
    $$('#isi .gl[data-g]').forEach(function (g) { var t = x.galat[g.dataset.g] || ''; g.textContent = t; var i = $('#isi [data-k="' + g.dataset.g + '"]'); if (i) i.setAttribute('aria-invalid', !!t); });
  },
  ket: function (x) { var n = Object.keys(x.galat).length; return n ? ik('error') + '<span class="mrh">' + n + ' isian perlu diperiksa</span>' : x.gagal ? ik('cloud_off') + '<span class="mrh">Belum tersimpan: ' + e(x.gagal) + '</span>' : x.kirim ? ik('refresh', 'putar') + 'Menyimpan…' : x.kotor ? ik('edit_note') + 'Menunggu selesai mengetik…' : x.disimpan ? ik('cloud_done') + 'Terakhir disimpan: ' + tgl(x.disimpan) + ' WITA' : ik('schedule') + 'Belum ada isian tersimpan'; },
  ingat: debounce(function () { try { var o = {}; Object.keys(Form.f).forEach(function (k) { var x = Form.f[k]; if (x.kotor) o[k] = { id: x.id, modul: x.modul, jenjang: x.jenjang, bulan: x.bulan, tahun: x.tahun, data: x.data, rev: x.rev, status: x.status, disimpan: x.disimpan, catatan: x.catatan, galat: {}, kotor: true }; }); if (Sesi.me) sessionStorage.setItem('uk_form', JSON.stringify(o)); } catch (z) { } }, 200),
  pulih: function () { if (Object.keys(this.f).length) return; try { this.f = JSON.parse(sessionStorage.getItem('uk_form') || '{}'); } catch (z) { } var me = this; Object.keys(this.f).forEach(function (k) { me.jadwal(me.f[k]); }); },
  bersih: function () { var f = this.f; Object.keys(f).forEach(function (k) { clearTimeout(f[k].t); }); this.f = {}; }
};
window.addEventListener('beforeunload', function (ev) { if (Form.adaKotor()) { ev.preventDefault(); ev.returnValue = ''; } });
/* hasil simpan langsung ditambal ke cache: dashboard & status ikut baru tanpa panggilan tambahan */
function tambalLap(tahun, h) { var p = { tahun: tahun }, d = Data.c[Data.k('pkm.data', p)]; if (!d) return; var l = d.d.lap.filter(function (x) { return x.id !== h.id; }); l.push(h); Data.ep++; Data.jalan = {}; Data.isi('pkm.data', p, Object.assign({}, d.d, { lap: l })); }

/* ---------- komponen formulir */
function nl(v) { return v === undefined || v === null || v === '' ? '' : typeof v === 'number' ? _nf.format(v) : v; }
function isian(k, x, baca, o) { o = o || {}; return '<input data-k="' + k + '" inputmode="numeric" autocomplete="off" placeholder="0" value="' + e(nl(o.v !== undefined ? o.v : x.data[k])) + '"' + (baca ? ' disabled' : '') + ' aria-label="' + e(o.l || '') + '"' + (x.galat[k] ? ' aria-invalid="true"' : '') + '>'; }
function gl(k, x) { return '<small class="gl" data-g="' + k + '" role="alert">' + e(x.galat[k] || '') + '</small>'; }
function kotakAngka(q, x, baca) { return '<div class="fld"><label>' + e(q.l) + (q.wajib ? ' <i>*</i>' : '') + '</label><div class="sat">' + isian(q.k, x, baca, { l: q.l }) + '<span>' + e(q.sat || 'siswa') + '</span></div>' + gl(q.k, x) + '</div>'; }
function oto(id, l, ket) { return '<div class="fld oto"><label>' + e(l) + '</label><output data-o="' + id + '">0</output><small data-o="' + id + '_k">' + e(ket || '') + '</small></div>'; }
function n(x, k) { var v = S.bilangan(x.data[k]); return v > 0 ? v : 0; }
function nj(x, ks) { return ks.reduce(function (s, k) { return s + n(x, k); }, 0); }
function tulis(o) { Object.keys(o).forEach(function (k) { var el = $('#isi [data-o="' + k + '"]'); if (el) el.textContent = o[k]; }); }
function kepalaForm(judul, x, ekstra) { return kepala(judul, 'Puskesmas ' + e(namaPkm(Sesi.me.pkm)) + ' · Periode ' + S.BULAN[x.bulan - 1] + ' ' + x.tahun + ' ' + pil(x.status), (ekstra || '') + pilihTahun() + pilihBulan()); }
function infoForm(x) { var k = Form.kunci(x), o = ''; if (x.status === 'PP') o += '<div class="info pp">' + ik('edit_note') + '<div><b>Dikembalikan untuk diperbaiki</b><p>' + e(x.catatan) + '</p></div></div>'; if (k) o += '<div class="info">' + ik('lock') + '<div><p>' + e(k) + '</p></div></div>'; return o; }
function barAksi(x, kiri, kanan) { var b = Form.kunci(x); return '<div class="bar">' + (kiri || '') + '<span class="smp" data-simpan="' + x.id + '">' + Form.ket(x) + '</span>' + (b ? '' : '<button type="button" class="btn" data-a="draf">Simpan Draf</button>') + '<button type="button" class="btn polos" data-a="pratinjau">Pratinjau</button>' + (kanan || '') + '</div>'; }
function tblKirim(x) { return Form.kunci(x) ? '' : '<button type="button" class="btn utama" data-a="kirim">' + ik('send') + 'Kirim Laporan</button>'; }
function dataPkm() { return Data.intip('pkm.data', { tahun: ST.tahun }); }
function tabelPratinjau(modul, data, pagu) {
  if (modul === 'ANS') return S.ANS_TEKS.map(function (q) { return '<h3>' + e(q.l) + '</h3><p class="prg">' + (data[q.k] ? e(data[q.k]) : '—') + '</p>'; }).join('');
  if (modul === 'ANG') return '<div class="tbl"><table><thead><tr><th>Subkegiatan</th><th class="r">Realisasi bulan ini</th><th class="r">Keluaran</th><th class="r">Fisik</th><th>Kendala</th></tr></thead><tbody>' + (pagu || []).map(function (p) { var d = data[p.id] || {}; return '<tr><td>' + e(p.sub) + '<small>' + e(p.program + ' · ' + p.sumber) + '</small></td><td class="r">' + rp(d.r) + '</td><td class="r">' + fmt(d.o) + ' ' + e(p.satuan) + '</td><td class="r">' + (d.f === undefined ? '—' : pct(d.f)) + '</td><td>' + e(d.k || '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';
  return S.MODUL[modul].bagian.map(function (b) { return b.grup.map(function (g) {
    var lp = g.tipe === 'lp'; return '<h3>' + e(g.n || b.judul) + '</h3><div class="tbl"><table><thead><tr><th>Indikator</th>' + (lp ? '<th class="r">L</th><th class="r">P</th>' : '') + '<th class="r">Jumlah</th></tr></thead><tbody>' + g.field.map(function (q) { return '<tr><td>' + e(q.l) + '</td>' + (lp ? '<td class="r">' + fmt(data[q.k + '_L']) + '</td><td class="r">' + fmt(data[q.k + '_P']) + '</td><td class="r"><b>' + fmt(S.jumlah(data, [q.k + '_L', q.k + '_P'])) + '</b></td>' : '<td class="r"><b>' + fmt(data[q.k]) + '</b></td>') + '</tr>'; }).join('') + '</tbody></table></div>';
  }).join(''); }).join('');
}
function kirimForm(x, sas) {
  var b = S.bersihkan(x.modul, x.data), kg = S.wajibKosong(x.modul, b.data); if (x.modul === 'ANG' && !Object.keys(b.data).some(function (k) { return b.data[k].r !== undefined; })) return toast('Isi realisasi minimal satu subkegiatan. Isi 0 bila belum ada realisasi.', 'galat');
  if (Object.keys(b.galat).length || Object.keys(kg).length) {
    x.galat = Object.assign({}, kg, b.galat); toast('Lengkapi isian yang ditandai sebelum mengirim.', 'galat');
    if (x.modul === 'UKS') { var k0 = Object.keys(x.galat)[0]; S.MODUL.UKS.bagian.forEach(function (bg, i) { if (S.kunciBagian(bg).some(function (q) { return q.k === k0; })) ST.bag = i; }); }
    Router.gambar(true); var i = $('#isi [aria-invalid="true"]'); if (i) i.focus(); return;
  }
  var w = S.peringatan(x.modul, b.data, sas, x.jenjang);
  tanya('Kirim laporan ' + (x.modul === 'UKS' ? namaLap(x) : S.MODUL[x.modul].n) + '?', '<p>Laporan <b>' + S.BULAN[x.bulan - 1] + ' ' + x.tahun + '</b> akan dikirim ke Dinas Kesehatan dan tidak dapat diubah selama diverifikasi.</p>' + (w.length ? '<div class="info mv">' + ik('warning') + '<div><b>Periksa kembali</b><ul>' + w.map(function (t) { return '<li>' + e(t) + '</li>'; }).join('') + '</ul></div></div>' : ''), 'Kirim', function (el) {
    el.disabled = true; el.textContent = 'Mengirim…'; Form.simpan(x, false, true).then(function () { Modal.tutup(); toast('Laporan terkirim. Status: Menunggu Verifikasi.'); Router.gambar(true); }, function (er) { if (er.code !== 'KONFLIK') { Modal.tutup(); galatToast(er); Router.gambar(true); } });
  });
}
function aksiForm(x, sas) {
  return { draf: function () { var f = x(); Form.simpan(f).then(function () { toast('Draf tersimpan.'); }, function (er) { if (er.code !== 'KONFLIK') galatToast(er); }); }, kirim: function () { kirimForm(x(), sas && sas()); },
    pratinjau: function () { var f = x(), d = dataPkm(); Modal.buka({ judul: 'Pratinjau ' + (f.modul === 'UKS' ? namaLap(f) : S.MODUL[f.modul].n) + ' · ' + S.BULAN[f.bulan - 1] + ' ' + f.tahun, lebar: 'lebar', isi: tabelPratinjau(f.modul, S.bersihkan(f.modul, f.data).data, d && d.pagu), kaki: '<button type="button" class="btn utama" data-m="tutup">Tutup</button>' }); } };
}
/* pasang titik ribuan saat keluar dari isian */
document.addEventListener('focusout', function (ev) { var t = ev.target; if (t.matches && t.matches('#isi input[data-k]:not([data-des]),input[data-rb]')) { var v = S.bilangan(t.value); if (v !== null && v >= 0) t.value = _nf.format(v); } });
document.addEventListener('focusin', function (ev) { var t = ev.target; if (t.matches && t.matches('#isi input[data-k]')) t.select(); });
/* Enter = pindah ke isian berikutnya */
document.addEventListener('keydown', function (ev) { if (ev.key !== 'Enter' || !ev.target.matches('#isi input[data-k]')) return; ev.preventDefault(); var l = $$('#isi input[data-k]:not([disabled])'), i = l.indexOf(ev.target); if (l[i + 1]) l[i + 1].focus(); });

/* ================= Input UKS: satu formulir empat bagian untuk tiap jenjang */
function fUks() { return Form.ambil(dataPkm(), 'UKS', ST.jenjang, ST.bulan); }
function bagIsi(x, i) { return S.kunciBagian(S.MODUL.UKS.bagian[i]).some(function (q) { return S.bilangan(x.data[q.k]) !== null; }); }
Halaman['in-uks'] = {
  judul: 'Input Laporan Bulanan UKS', muat: function () { return [['pkm.data', { tahun: ST.tahun }]]; }, jaga: function () { return Form.adaKotor(); }, masuk: function () { ST.bag = 0; },
  html: function (d) {
    var x = fUks(), baca = !!Form.kunci(x), B = S.MODUL.UKS.bagian, b = B[ST.bag], s = d.sas.UKS, jn = S.JENJANG.filter(function (j) { return j.id === ST.jenjang; })[0].n, no = 0;
    var grup = b.grup.map(function (g) {
      no++; if (g.tipe === 'lp') return '<div class="sub"><div class="subj"><i>' + no + '</i><h3>' + e(g.n) + '</h3></div><div class="tbl"><table class="lp"><thead><tr><th>Indikator</th><th class="r">Laki-laki (L)</th><th class="r">Perempuan (P)</th><th class="r">Total</th><th class="r">% dari diperiksa</th></tr></thead><tbody>' + g.field.map(function (q) { return '<tr' + (q.induk ? ' class="induk"' : '') + '><td>' + e(q.l) + gl(q.k + '_L', x) + gl(q.k + '_P', x) + '</td><td class="r">' + isian(q.k + '_L', x, baca, { l: q.l + ' laki-laki' }) + '</td><td class="r">' + isian(q.k + '_P', x, baca, { l: q.l + ' perempuan' }) + '</td><td class="r"><output data-o="t_' + q.k + '"></output></td><td class="r pc" data-o="p_' + q.k + '"></td></tr>'; }).join('') + '</tbody></table></div></div>';
      var ot = g.id === 'jar' ? oto('sis', 'Total Peserta Didik Dijaring', 'Otomatis') + oto('cap', 'Persentase Capaian Bulan Ini', 'Penyebut: ' + fmt(S.angka(s[ST.jenjang + '_sis'])) + ' sasaran setahun') + oto('kum', 'Kumulatif Tahun Ini', '') : g.id === 'gizi' ? oto('gz', 'Total Diperiksa', 'Otomatis') + oto('gzp', 'Persentase Gizi Normal', '') + oto('tbp', 'Persentase Risiko Stunting', '') : g.id === 'anem' ? oto('anT', 'Total', 'Otomatis') : '';
      return '<div class="sub ' + (g.separuh ? 'separuh' : '') + '">' + (g.n ? '<div class="subj"><i>' + no + '</i><h3>' + e(g.n) + '</h3></div>' : '') + '<div class="isian">' + g.field.map(function (q) { return kotakAngka(q, x, baca); }).join('') + ot + '</div></div>';
    }).join('');
    return kepalaForm(this.judul, x) + '<div class="saring">' + chip('jenj', S.JENJANG.map(function (j) { return { v: j.id, t: j.n }; }), ST.jenjang) + '<span class="sas">' + ik('school') + 'Sasaran Sekolah: <b>' + fmt(S.angka(s[ST.jenjang + '_sek'])) + '</b></span><span class="sas">' + ik('groups') + 'Sasaran Peserta Didik: <b>' + fmt(S.angka(s[ST.jenjang + '_sis'])) + '</b></span></div>' + infoForm(x) +
      '<div class="kartu langkah">' + B.map(function (y, i) { var sl = i !== ST.bag && bagIsi(x, i); return '<button type="button" data-a="bag" data-v="' + i + '" class="' + (sl ? 'sl' : '') + '"' + (i === ST.bag ? ' aria-current="step"' : '') + '><i>' + (sl ? ik('check') : i + 1) + '</i><span><small>Langkah ' + (i + 1) + (i === ST.bag ? ' · Aktif' : sl ? ' · Terisi' : '') + '</small>' + e(y.n) + '</span></button>'; }).join('') + '</div>' +
      '<section class="kartu frm"><div class="kj"><div><h2>Bagian ' + b.huruf + ': ' + e(b.judul) + '</h2><p>' + e(b.sub) + '</p></div><span class="pil tv">' + ik('school') + 'Jenjang: ' + e(jn) + '</span></div><div class="subs">' + grup + '</div></section>' +
      barAksi(x, ST.bag ? '<button type="button" class="btn" data-a="bag" data-v="' + (ST.bag - 1) + '">' + ik('arrow_back') + 'Kembali</button>' : '', ST.bag < 3 ? '<button type="button" class="btn utama" data-a="bag" data-v="' + (ST.bag + 1) + '">Lanjut ke Bagian ' + (ST.bag + 2) + ik('arrow_forward') + '</button>' : tblKirim(x));
  },
  pasang: function () { this.hitung(); },
  hitung: function () {
    var x = fUks(), d = dataPkm(), sis = nj(x, ['dL', 'dP']), s = S.angka(d.sas.UKS[ST.jenjang + '_sis']), lain = 0, gz = nj(x, S.GIZI), o = {};
    d.lap.forEach(function (l) { if (l.modul === 'UKS' && l.jenjang === ST.jenjang && l.id !== x.id) lain += S.jumlah(l.data, ['dL', 'dP']); });
    o.sis = fmt(sis); o.cap = pct(S.persen(sis, s)); o.kum = fmt(lain + sis); o.kum_k = pct(S.persen(lain + sis, s)) + ' dari sasaran setahun'; o.gz = fmt(gz); o.gzp = pct(S.persen(n(x, 'gN'), gz)); o.gzp_k = 'Penyebut: ' + fmt(gz) + ' diperiksa'; o.tbp = pct(S.persen(n(x, 'tbu'), gz)); o.tbp_k = 'Penyebut: ' + fmt(gz) + ' diperiksa'; o.anT = fmt(nj(x, ['anL', 'anP']));
    S.MODUL.UKS.bagian[ST.bag].grup.forEach(function (g) { if (g.tipe !== 'lp') return; var tot = g.dari === 'dijaring' ? sis : g.dari ? nj(x, [g.dari + '_L', g.dari + '_P']) : g.field.reduce(function (t, q) { return t + nj(x, [q.k + '_L', q.k + '_P']); }, 0); g.field.forEach(function (q) { var v = nj(x, [q.k + '_L', q.k + '_P']); o['t_' + q.k] = fmt(v); o['p_' + q.k] = pct(S.persen(v, tot)); }); });
    tulis(o);
  },
  ketik: function (t) { if (!t.dataset.k) return; var x = fUks(); Form.set(x, t.dataset.k, t.value); Form.tanda(x); this.hitung(); },
  aksi: Object.assign({ jenj: function (el) { ST.jenjang = el.dataset.v; ST.bag = 0; Router.gambar(true); }, bag: function (el) { ST.bag = +el.dataset.v; Router.gambar(true); window.scrollTo(0, 0); } }, aksiForm(fUks, function () { return dataPkm().sas.UKS; }))
};

/* ================= Input SPM */
function fSpm() { return Form.ambil(dataPkm(), 'SPM', '', ST.bulan); }
Halaman['in-spm'] = {
  judul: 'Input Laporan Bulanan SPM', muat: Halaman['in-uks'].muat, jaga: Halaman['in-uks'].jaga,
  html: function (d) {
    var x = fSpm(), baca = !!Form.kunci(x), b = S.MODUL.SPM.bagian[0], s = d.sas.SPM;
    return kepalaForm(this.judul, x) + infoForm(x) + '<section class="kartu frm"><div class="kj"><div><h2>' + e(b.judul) + '</h2><p>' + e(b.sub) + '</p></div></div><div class="tbl"><table class="lp"><thead><tr><th>Jalur pelayanan</th><th class="r">Laki-laki (L)</th><th class="r">Perempuan (P)</th><th class="r">Total bulan ini</th><th class="r">Kumulatif</th><th class="r">Sasaran setahun</th><th class="r">Capaian</th></tr></thead><tbody>' +
      S.JALUR.map(function (j) { return '<tr><td>' + e(j.n) + gl(j.id + '_L', x) + gl(j.id + '_P', x) + '</td><td class="r">' + isian(j.id + '_L', x, baca, { l: j.n + ' laki-laki' }) + '</td><td class="r">' + isian(j.id + '_P', x, baca, { l: j.n + ' perempuan' }) + '</td><td class="r"><output data-o="t_' + j.id + '"></output></td><td class="r" data-o="k_' + j.id + '"></td><td class="r">' + fmt(S.angka(s[j.id])) + '</td><td class="r pc" data-o="p_' + j.id + '"></td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="3">Total</td><td class="r" data-o="t_"></td><td class="r" data-o="k_"></td><td class="r">' + fmt(S.jumlah(s, S.JALUR.map(function (j) { return j.id; }))) + '</td><td class="r pc" data-o="p_"></td></tr></tfoot></table></div><p class="ket">Sasaran SPM hanya tahunan. Capaian = pelayanan Januari sampai bulan ini ÷ sasaran setahun.</p></section>' + barAksi(x, '', tblKirim(x));
  },
  pasang: function () { this.hitung(); },
  hitung: function () { var x = fSpm(), d = dataPkm(), o = {}, T1 = 0, K = 0, SS = 0; S.JALUR.forEach(function (j) { var ks = [j.id + '_L', j.id + '_P'], v = nj(x, ks), k = v, s = S.angka(d.sas.SPM[j.id]); d.lap.forEach(function (l) { if (l.modul === 'SPM' && l.bulan < x.bulan) k += S.jumlah(l.data, ks); }); o['t_' + j.id] = fmt(v); o['k_' + j.id] = fmt(k); o['p_' + j.id] = pct(S.persen(k, s)); T1 += v; K += k; SS += s; }); o.t_ = fmt(T1); o.k_ = fmt(K); o.p_ = pct(S.persen(K, SS)); tulis(o); },
  ketik: function (t) { if (!t.dataset.k) return; var x = fSpm(); Form.set(x, t.dataset.k, t.value); Form.tanda(x); this.hitung(); }, aksi: aksiForm(fSpm)
};

/* ================= Input CKG */
function fCkg() { return Form.ambil(dataPkm(), 'CKG', '', ST.bulan); }
Halaman['in-ckg'] = {
  judul: 'Input Laporan Bulanan CKG', muat: Halaman['in-uks'].muat, jaga: Halaman['in-uks'].jaga,
  html: function (d) {
    var x = fCkg(), baca = !!Form.kunci(x), s = d.sas.CKG, q = S.MODUL.CKG.bagian[0], per = {}, kum = 0, nb = S.BULAN[x.bulan - 1], br = ''; d.lap.forEach(function (l) { if (l.modul === 'CKG') per[l.bulan] = l; });
    for (var b = 1; b <= x.bulan; b++) { var l = per[b], v = l ? S.angka(l.data.lay) : 0, sb = S.angka(s['b' + b]), ini = b === x.bulan; kum += v; br += '<tr' + (ini ? ' class="induk"' : '') + '><td>' + S.BULAN[b - 1] + ' ' + x.tahun + (ini ? ' (berjalan)' : '') + '</td><td class="r">' + fmt(sb) + '</td><td class="r"' + (ini ? ' data-o="rv"' : '') + '>' + fmt(v) + '</td><td class="r pc"' + (ini ? ' data-o="rp"' : '') + '>' + pct(S.persen(v, sb)) + '</td><td class="r"' + (ini ? ' data-o="rk"' : '') + '>' + fmt(kum) + '</td><td>' + pil(l ? l.status : 'BD') + '</td></tr>'; }
    return kepalaForm(this.judul, x) + infoForm(x) + '<div class="kpi2">' + kpi('Sasaran Tahunan (' + x.tahun + ')', fmt(S.angka(s.th)), 'Ditetapkan Dinas Kesehatan', 'target') + kpi('Sasaran Bulan Ini (' + nb + ')', fmt(S.angka(s['b' + x.bulan])), 'Ditetapkan Dinas Kesehatan', 'calendar_month') + '</div>' +
      '<section class="kartu frm"><div class="kj"><div><h2>' + e(q.judul) + '</h2><p>' + e(q.sub) + '</p></div></div><div class="isian">' + kotakAngka(q.grup[0].field[0], x, baca) + oto('pb', 'Persentase Bulanan', 'Terhadap sasaran ' + nb) + oto('ku', 'Jumlah Layanan Kumulatif', S.namaKum(x.bulan)) + oto('pk', 'Persentase Kumulatif', 'Terhadap sasaran setahun') + oto('ss', 'Sisa Sasaran Tahunan', 'Hingga Desember ' + x.tahun) + '</div></section>' +
      kartu('Riwayat Input CKG', S.namaKum(x.bulan) + ' ' + x.tahun, '<div class="tbl"><table><thead><tr><th>Periode</th><th class="r">Sasaran bulanan</th><th class="r">Jumlah layanan</th><th class="r">Capaian</th><th class="r">Kumulatif</th><th>Status</th></tr></thead><tbody>' + br + '</tbody></table></div>') + barAksi(x, '', tblKirim(x));
  },
  pasang: function () { this.hitung(); },
  hitung: function () { var x = fCkg(), d = dataPkm(), v = n(x, 'lay'), s = d.sas.CKG, k = v, th = S.angka(s.th), sb = S.angka(s['b' + x.bulan]); d.lap.forEach(function (l) { if (l.modul === 'CKG' && l.bulan < x.bulan) k += S.angka(l.data.lay); }); var p = pct(S.persen(v, sb)); tulis({ pb: p, ku: fmt(k), pk: pct(S.persen(k, th)), ss: fmt(Math.max(0, th - k)), rv: fmt(v), rp: p, rk: fmt(k) }); },
  ketik: function (t) { if (!t.dataset.k) return; var x = fCkg(); Form.set(x, t.dataset.k, t.value); Form.tanda(x); this.hitung(); }, aksi: aksiForm(fCkg, function () { return { b: dataPkm().sas.CKG['b' + ST.bulan] }; })
};
