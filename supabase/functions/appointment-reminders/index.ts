import {createClient} from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
Deno.serve(async(req)=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const secret=Deno.env.get("APPOINTMENT_CRON_SECRET");
 if(!secret||req.headers.get("x-cron-secret")!==secret)return new Response("Unauthorized",{status:401});
 try{
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
 webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT")!,Deno.env.get("APPOINTMENT_VAPID_PUBLIC_KEY")!,Deno.env.get("APPOINTMENT_VAPID_PRIVATE_KEY")!);
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
 const get=(type:string)=>parts.find(p=>p.type===type)?.value;
 const today=get("year")+"-"+get("month")+"-"+get("day");
 if(Number(get("hour"))!==8)return Response.json({skipped:"Outside 8 AM Eastern reminder window"});
 const last=new Date(Date.parse(today)+14*86400000).toISOString().slice(0,10);
 const {data:appointments,error}=await db.from("appointments").select("id,user_id,appointment_date,reminder_days,repeat_reminder").gte("appointment_date",today).lte("appointment_date",last).gte("reminder_days",0);
 if(error)throw error;
 let sent=0,failed=0;
 for(const a of appointments||[]){
 const days=Math.round((Date.parse(a.appointment_date)-Date.parse(today))/86400000);
 if(a.repeat_reminder?days>a.reminder_days:days!==a.reminder_days)continue;
 const {data:subs,error:subError}=await db.from("appointment_push_subscriptions").select("endpoint,subscription").eq("user_id",a.user_id);
 if(subError)throw subError;
 for(const s of subs||[]){
 const row={appointment_id:String(a.id),endpoint:s.endpoint,reminder_date:today};
 const {error:claim}=await db.from("appointment_reminder_deliveries").insert(row);
 if(claim){if(claim.code==="23505")continue;throw claim;}
 try{await webpush.sendNotification(s.subscription,JSON.stringify({type:"appointment-reminder"}));sent++;}
 catch(e){failed++;const status=(e as {statusCode?:number}).statusCode;
 if(status===404||status===410)await db.from("appointment_push_subscriptions").delete().eq("user_id",a.user_id).eq("endpoint",s.endpoint);
 await db.from("appointment_reminder_deliveries").delete().match(row);}
 }
 }
 return Response.json({sent,failed});
 }catch{return Response.json({error:"Appointment reminder processing failed"},{status:500});}
});
