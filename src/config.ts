export const APP_CONFIG = {
  /** Registered viewpoint used on boot. Only `schematic` ships in v0.1. */
  viewpointId: 'schematic',
  /** Register the measurement tool to demonstrate the plugin surface. */
  showMeasureDemo: true,
  /** Load data/knowledge/*.json and turn each top-level category into a layer. */
  showKnowledgeLayers: true,
  /**
   * Optional maintainer-authored notice. It is shown when boundary/viewpoint
   * data changes; empty means no notice. Official deployments must attach
   * their own approval number to the viewpoint pack, never fabricate one.
   */
  boundaryNotice: '',
  /** Initial view: centre on this longitude and tilt the north pole toward the camera. */
  initialLongitude: 105,
  initialTilt: 12,
} as const
