/* AMI SALUD 360 Nube · TIPO DE USUARIO VERIFICADO (v175, 17 dic 2026)
   Un solo sitio decide si la cédula es TTP, particular o convenio: rpc usuario_tipo. Lo usan la agenda, el registro, la ficha y todos los cobros.
   Bloqueado = particular (titular y núcleo), con el aviso de por qué. Al quedar al día vuelve a TTP solo. */
(function () {
  const N = { TTP: '💳 TTP', PARTICULAR: '🧑 Particular', CONVENIO: '🤝 Convenio' };
  window.usuTipo = async doc => { const d = String(doc || '').replace(/\D/g, ''); if (d.length < 5) return null; const { data, error } = await sb.rpc('usuario_tipo', { p_doc: d }); if (error) throw error; if (window.ttpAlerta) window.ttpAlerta(data, d); return data; };
  window.usuAviso = u => !u ? '' : '<div class="aviso ' + ({ ok: u.tipo === 'PARTICULAR' ? 'info' : 'ok', alerta: 'nar', bloq: 'mal' }[u.nivel] || 'info') + '" style="margin-top:8px">' + (u.nivel === 'bloq' ? '🔒 ' : u.nivel === 'alerta' ? '⚠ ' : '✔ ') + '<b>Se atiende como ' + N[u.tipo] + '.</b> ' + esc(u.aviso) + '</div>';
  /* Pone el tipo en un selector y el aviso debajo */
  let n = 0;
  window.usuPoner = async (doc, sel) => { const s = $(sel), t = ++n; if (!s) return null; let b = $(sel + 'Av'); if (!b) { b = document.createElement('div'); b.id = sel + 'Av'; s.insertAdjacentElement('afterend', b); } b.innerHTML = '';
    let u; try { u = await window.usuTipo(doc); } catch (e) { if (t === n) b.innerHTML = '<div class="aviso nar" style="margin-top:8px">No pude verificar si es TTP. Revise el internet.</div>'; return null; } if (t !== n || !$(sel) || !u) return null;
    const op = s.querySelector('option[value="TTP"]'); if (op) op.disabled = u.tipo !== 'TTP'; if (!(u.tipo === 'PARTICULAR' && s.value === 'PARTICULAR_10')) s.value = u.tipo; b.innerHTML = window.usuAviso(u); return u; };
})();
