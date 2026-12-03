// All user-facing text lives here so the six UN languages can be added later.
export const S = {
  appName: 'VIA UN', tagline: 'Virtual Indoor Assistance for the United Nations at Geneva', hello: 'Where do you need to go?',
  prefs: 'User preferences', pickStart: 'Select starting point', pickDest: 'Select destination', start: 'Start', from: 'From', to: 'To',
  swap: 'Swap start and destination', back: 'Back', next: 'Next', map: 'Route overview', exit: 'Exit route', done: 'Done',
  standard: 'Standard route', accessible: 'Accessible route', routeType: 'Route type',
  rightHand: 'Right-hand layout', leftHand: 'Left-hand layout', layout: 'App layout',
  small: 'Small', medium: 'Medium (default)', large: 'Large', textSize: 'Text size',
  arrived: 'You have arrived', arrivedText: 'You have arrived at your destination.', confirm: 'Confirm', startNew: 'Start new',
  leave: 'Leave this route?', leaveYes: 'Yes, leave', leaveNo: 'No, stay', search: 'Search rooms and places', none: 'No matches.',
  noRoute: 'No route available', noRouteText: 'There is no route for this start and destination yet.',
  noAccessible: 'There is no accessible route for this start and destination yet. Please ask the reception desk for help.',
  overview: 'Route steps', steps: 'Show route steps', mapShow: 'Show 3D map', mapTitle: 'Campus map', mapAria: '3D map of the Palais des Nations. The route steps are also available as text.',
  mapMissing: 'The map data could not be loaded.', mapFail: 'The 3D map is not available on this device. Use the route steps instead.', layers: 'Map layers',
  floors: 'Floors', allFloors: 'All', floorHint: 'Pick a floor to cut away the floors above it. Pins show the floor they are on.',
  mapNote: 'Buildings and paths are from OpenStreetMap. Door and gate positions are being checked on site and can still be off by a few metres.',
  gToilets: 'Accessible toilets', gRooms: 'Conference rooms', gServices: 'Services', gDoors: 'Doors and gates', gTransport: 'Transport', gSmoking: 'Smoking shelters',
  nearestWc: 'Nearest accessible toilet', unverified: 'Unverified directions', unverifiedText: 'Some of these directions have not been checked on site. Follow the signs and ask Security if unsure.', updated: 'Content updated', offline: 'Works offline once opened.', stepFree: 'Step-free access', chooseBoth: 'Choose a start and a destination to begin.',
} as const;
