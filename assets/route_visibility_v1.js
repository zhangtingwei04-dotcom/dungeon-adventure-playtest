/* Shared navigation visibility: normal routes are visible, explicit hidden routes need discovery. */
(function(root){'use strict';
 function visible(route,discovered=false){return !!route&&(route.hidden!==true||discovered===true);}
 function adjacent(routes,scene,discovered=()=>false){
  return routes.filter(r=>r.from===scene&&visible(r,discovered(r)));
 }
 root.DungeonRouteVisibilityV1=Object.freeze({visible,adjacent});
})(window);
