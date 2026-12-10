/* Games whose rules run in the browser against the learner's real Ladder (Palm Beat and, since 7.18.0, Topo Loco).
   One place says which module owns a project's signals, so the editor, the plant, the Ladder builder, USB output and the
   variable tables no longer ask «is this Palm Beat?» one by one. Pure lookups: no DOM, no state. */
(function (root) {
  'use strict';
  const modules = () => ({ palmbeat: root.PalmBeat, topo: root.TopoGame });
  const owner = project => { const id = project?.recreation?.game; return id && Object.hasOwn(modules(), id) ? modules()[id] || null : null; };
  const api = {
    ids: ['palmbeat', 'topo'],
    // True when the project is one of those games (its signals, results and scan adapter belong to the game).
    isEngine: project => !!owner(project),
    // The game's own classification of a signal; any other project gets the generic one from Palm Beat's table.
    signalInfo: (project, address) => (owner(project) || root.PalmBeat).signalInfo(project, address),
    // Is this signal a virtual reference of the game (detectors, hammers, results...) that must never receive a GPIO?
    isVirtual: (project, address) => !!owner(project) && !!owner(project).signalInfo(project, address).virtual,
    // Read-only results the Ladder may read but never write.
    results: project => owner(project)?.IO?.results || [],
    // The physical push-buttons of the game (what the player presses).
    buttons: project => { const game = owner(project); return game ? (game.playerButtons?.(project.recreation.palmBeat) || game.IO.buttons || []) : []; },
    // Short name for messages.
    name: project => ({ palmbeat: 'Palm Beat', topo: 'Topo Loco' })[project?.recreation?.game] || 'el juego',
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RecreationGames = api;
})(typeof window === 'undefined' ? globalThis : window);
