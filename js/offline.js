/* Animes Z - liga o modo sem internet (ver sw.js). */
if("serviceWorker"in navigator){
  navigator.serviceWorker.register("sw.js").catch(function(){});
  if(/AnimesZApp/.test(navigator.userAgent))navigator.serviceWorker.ready.then(function(r){r.active.postMessage("baixar-capas")});
}
