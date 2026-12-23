import { apps, paint } from './ui/gt4/apps.js'

export { apps, paint }
export { sample } from './sample.mjs'

export const viewport = { width: 1280, height: 720 }

// App name, description, and default position in the reference viewport.
export const catalog = {
  position: ['Position', 'Your current position in a race.', 35, 14],
  lap: ['Lap', 'Current lap and total laps.', 156, 14],
  lapTimes: ['Lap Times', 'Best and last completed laps to the millisecond.', 1048, 10],
  pedals: ['Pedals', 'Brake and throttle input bars.', 42, 597],
  tires: ['Tires', 'Estimated tire heat and wear, plus puncture and wheel damage indicators.', 96, 597],
  fuel: ['Fuel and Warnings', 'Fuel, optional nitrous, driving aids, brake and oil warnings.', 168, 627],
  gForce: ['G-Meter', 'Lateral acceleration from −2 to +2 G.', 450, 652],
  digital: ['Digital Gauges', 'Speed, gear, segmented tachometer, shift light and downshift suggestion.', 969, 626],
  analog: ['Analog Gauges', 'Twin dials with fuel, warnings, pedals, gear, speed, odometer, lateral G and optional boost.', (viewport.width - apps.analog.width) / 2, 515],
}

// Omit the empty boost margin when sizing the naturally aspirated preview.
export const previewWidths = { analog: 670 }

const race = ['position', 'lap', 'lapTimes']
export const layouts = {
  Chase: [...race, 'pedals', 'tires', 'fuel', 'gForce', 'digital'],
  Bumper: [...race, ['tires', 191, 594], 'analog'],
}
