/* Guía de práctica: demostración con El Supervisor, pistas progresivas y qué revisar si algo falla. Aislada del editor, del motor y de la placa. */
(function () {
  'use strict';
  const instances = new WeakMap();
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function mount(host, lesson) {
    if (!host) return;
    instances.get(host)?.();
    host.replaceChildren();
    if (!lesson?.demoFile) return;
    host.className = 'practice-guide';
    host.innerHTML = `<section aria-label="Demostración con El Supervisor">
      <h3>Revisa el ciclo paso a paso</h3>
      <p class="pg-note">Aquí puedes detenerte en cada prueba que hará El Supervisor. Verás la planta resuelta como referencia visual, pero no se muestra ni se carga el programa Ladder.</p>
      <div class="pg-plant"></div></section>
    <section class="pg-help"><h3>¿Cómo empezar?</h3><p>Inténtalo primero; abre sólo la pista que necesites. Ninguna pista te da el Ladder resuelto.</p>
      ${(lesson.hints || []).map((text, i) => `<details><summary>Pista ${i + 1} · ${['Entender', 'Organizar', 'Comprobar'][i] || 'Avanzar'}</summary><p>${esc(text)}</p></details>`).join('')}
      ${(lesson.trouble || []).length ? `<details><summary>Si no sale como esperabas</summary><ul>${lesson.trouble.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}
      <p class="pg-note">Carga la práctica, programa, valida y pulsa Simular: El Supervisor te pedirá probar la máquina paso a paso y gritará si algo se quema, se derrama o se desperdicia. Estos ejercicios no certifican un control de seguridad para máquinas reales.</p>
    </section>`;
    const preview = window.PracticePlant.mount(host.querySelector('.pg-plant'), lesson);
    instances.set(host, () => preview.destroy());
  }
  window.PracticeGuide = Object.freeze({mount});
})();
