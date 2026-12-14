'use strict';
// Static shell meshes, recorded before landscaping and user additions.
const structure=scene.children.filter(m=>m.isMesh);
function studyMeshes(){return structure.filter(m=>!m.material.transparent&&m.material!==louvreGlass)}
