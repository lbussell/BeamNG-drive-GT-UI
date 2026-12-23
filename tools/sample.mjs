// App browser artwork only. Runtime apps never fall back to sample readings.
export const sample = {
  position: { position: 6 },
  lap: { lap: 2, total: 3 },
  lapTimes: { best: 80292, last: 87107 },
  tires: { tires: { FL: { heat: 1 }, FR: { heat: 1 }, RL: { heat: 2 }, RR: { heat: 2 } } },
  fuel: { fuel: .77, nitrous: .58, assist: true, brakeWarning: true },
  pedals: { brake: .29, throttle: .82 },
  digital: { speed: 178, gear: '3', suggested: 2, unit: 'km/h', rpm: 7570, redline: 7800, shift: true },
  driving: {
    gear: '5', speed: 198, unit: 'km/h', rpm: 14000, redline: 18000, shift: false,
    odometer: 5, fuel: .95, brake: 1, throttle: 0, lateralG: .34,
  },
}
