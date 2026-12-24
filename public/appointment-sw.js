self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()));
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("push",e=>e.waitUntil(self.registration.showNotification("Medical Appointment Reminder",{body:"You have an upcoming appointment. Open Medical Records to view details.",data:{url:self.registration.scope}})));
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(w=>{const existing=w.find(c=>c.url.startsWith(self.registration.scope));return existing?existing.focus():self.clients.openWindow(self.registration.scope);}));});
