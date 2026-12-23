// Réglages 3D communs : angle, cadrage, lumière et rotation au scroll.
export const PEN = {
  roll: 108,
  pitch: 85,
  yaw: 30,
  fov: 'auto',
  distance: '105%',
  spinPerPx: 0.5,
  exposure: 0.75,
  toneMapping: 'aces',
  environment: 'neutral',
};

export const penProps = {
  orientation: `${PEN.roll}deg ${PEN.pitch}deg ${PEN.yaw}deg`,
  'field-of-view': PEN.fov,
  exposure: PEN.exposure,
  'tone-mapping': PEN.toneMapping,
  'environment-image': PEN.environment,
  'shadow-intensity': 0,
  autoplay: true, // joue l'animation des stylos rares (halo, ailes, étoiles…)
};

export const penOrientation = penProps.orientation;