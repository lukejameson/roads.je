/**
 * Layer managers for the map
 */

export { OfficialClosuresLayerManager } from './officialClosures';
export { OfficialSignsLayerManager } from './officialSigns';
export { UserClosuresLayerManager } from './userClosures';
export { ReferenceLayersManager } from './referenceLayers';
export { SelectionMarkerManager } from './selection';

// Re-export types from reference layers
export type { ReferenceLayers } from './referenceLayers';
