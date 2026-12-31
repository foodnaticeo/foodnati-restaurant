(function(){
  'use strict';
  let mobile = '';
  const send = data => window.FoodnatiNativeBubble?.postMessage(JSON.stringify(data));
  const start = window.foodnatiStartTokenSync;
  const stop = window.foodnatiStopTokenSync;
  window.foodnatiStartTokenSync = function(user){
    const result = start?.apply(this, arguments);
    mobile = String(user?.phoneNumber || '').replace(/^\+91/, '');
    if (/^[6-9]\d{9}$/.test(mobile)) send({action:'login',mobile});
    return result;
  };
  window.foodnatiStopTokenSync = function(){
    mobile = ''; send({action:'logout'}); return stop?.apply(this,arguments);
  };
  window.foodnatiBubbleSync = (restaurantId, ids) => {
    if(mobile) send({action:'sync',mobile,restaurantId:String(restaurantId),ids});
  };
})();
