// Check if the browser supports Promise, fetch, etc.
if (!window.Promise) {
  console.log('This browser does not support Promise.');
}
if (!window.fetch) {
  console.log('This browser does not support fetch.');
}
// Add more feature detections as needed
