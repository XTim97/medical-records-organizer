import React, {useEffect,useState} from "react";
import {supabase} from "./supabase";
const supported=()=>window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const registration=async()=>{const reg=await navigator.serviceWorker.register(import.meta.env.BASE_URL+"appointment-sw.js",{updateViaCache:"none"});await navigator.serviceWorker.ready;return reg;};
export function AppointmentNotifications({userId}){
 const [status,setStatus]=useState("Enable separately on each device.");
 const [busy,setBusy]=useState(false);
 const [enabled,setEnabled]=useState(false);
 const key=import.meta.env.VITE_APPOINTMENT_VAPID_PUBLIC_KEY || "";
 async function refresh(){
  if(!userId||!supported()) {setStatus("On iPad, open the installed Home Screen app to enable notifications.");return;}
  if(!key){setStatus("Cloud notification setup is not yet configured.");return;}
  try{const reg=await registration();const sub=await reg.pushManager.getSubscription();if(!sub){setEnabled(false);return;}
   const {data,error}=await supabase.from("appointment_push_subscriptions").select("endpoint").eq("user_id",userId).eq("endpoint",sub.endpoint).maybeSingle();if(error)throw error;
   setEnabled(!!data);setStatus(data?"Notifications enabled for this device.":"Enable notifications to register this device.");
  }catch(e){setStatus(e.message);}
 }
 useEffect(()=>{refresh();},[userId]);
 async function run(action){setBusy(true);try{
  if(!userId||!supported()||!key)throw Error("Notification setup is unavailable on this device.");
  if(action==="enable" && await Notification.requestPermission()!=="granted")throw Error("Notification permission was not granted.");
  const reg=await registration();let sub=await reg.pushManager.getSubscription();
  if(action==="enable"){
   if(!sub){const base64=key.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-key.length%4)%4);sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(base64),x=>x.charCodeAt(0))});}
   const {error}=await supabase.from("appointment_push_subscriptions").upsert({user_id:userId,endpoint:sub.endpoint,subscription:sub.toJSON()},{onConflict:"user_id,endpoint"});if(error)throw error;
   setEnabled(true);setStatus("Notifications enabled for this device.");
  }else if(action==="disable"){
   if(sub){const {error}=await supabase.from("appointment_push_subscriptions").delete().eq("user_id",userId).eq("endpoint",sub.endpoint);if(error)throw error;await sub.unsubscribe();}
   setEnabled(false);setStatus("Notifications disabled for this device.");
  }else{
   if(!sub||!enabled||Notification.permission!=="granted")throw Error("Enable notifications first.");
   await reg.showNotification("Medical Appointment Reminder",{body:"This is a test notification. Open your app to review appointments."});
   setStatus("Test notification displayed. This checks the device, not the daily cloud sender.");
  }
 }catch(e){setStatus(e.message);}finally{setBusy(false);}}
 return <section style={{marginTop:"24px"}}><h3>Appointment Notifications</h3><button disabled={busy||!key} onClick={()=>run(enabled?"disable":"enable")}>{enabled?"Disable on This Device":"Enable Notifications Here"}</button><button disabled={busy||!enabled} onClick={()=>run("test")}>Send Test Notification</button><p role="status">{status}</p></section>;
}
