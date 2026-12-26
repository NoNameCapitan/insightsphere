
/* Scorchline campaign definitions and defensive local progress storage. */
(()=>{'use strict';const T=(key,params)=>window.AshI18n.t(key,params);const key='ashfall-campaign-v1';const title=T("campaign.000"),subtitle=T("campaign.001"),synopsis=T("campaign.002");
const characters=[{id:'volkova',name:T("campaign.003"),role:T("campaign.004"),bio:T("campaign.005")},{id:'mir',name:T("campaign.006"),role:T("campaign.007"),bio:T("campaign.008")},{id:'orlov',name:T("campaign.009"),role:T("campaign.010"),bio:T("campaign.011")}];
const missions=[
{id:'beachhead',name:T("campaign.012"),region:T("campaign.013"),type:'economy',label:T("campaign.014"),duration:T("campaign.015"),brief:T("campaign.016"),goal:T("campaign.017"),intel:T("campaign.018"),debrief:T("campaign.019"),delivered:1600,credits:6500,tint:'dust',radio:[
{at:3,speaker:T("campaign.003"),text:T("campaign.020"),tone:'command'},
{at:28,speaker:T("campaign.006"),text:T("campaign.021"),tone:'intel'},
{at:60,speaker:T("campaign.009"),text:T("campaign.022"),tone:'warning'},
{at:100,speaker:T("campaign.003"),text:T("campaign.023"),tone:'command'},
{at:145,speaker:T("campaign.006"),text:T("campaign.024"),tone:'intel'}]},
{id:'blackout',name:T("campaign.025"),region:T("campaign.026"),type:'capture',label:T("campaign.027"),duration:T("campaign.028"),brief:T("campaign.029"),goal:T("campaign.030"),intel:T("campaign.031"),debrief:T("campaign.032"),credits:0,tint:'ash',radio:[
{at:3,speaker:T("campaign.003"),text:T("campaign.033"),tone:'command'},
{at:25,speaker:T("campaign.006"),text:T("campaign.034"),tone:'intel'},
{at:55,speaker:T("campaign.009"),text:T("campaign.035"),tone:'warning'},
{at:95,speaker:T("campaign.006"),text:T("campaign.036"),tone:'command'},
{at:145,speaker:T("campaign.003"),text:T("campaign.037"),tone:'command'}]},
{id:'iron_line',name:T("campaign.038"),region:T("campaign.039"),type:'defend',label:T("campaign.040"),duration:T("campaign.041"),brief:T("campaign.042"),goal:T("campaign.043"),intel:T("campaign.044"),debrief:T("campaign.045"),hold:240,credits:5000,tint:'industrial',radio:[
{at:3,speaker:T("campaign.006"),text:T("campaign.046"),tone:'intel'},
{at:38,speaker:T("campaign.003"),text:T("campaign.047"),tone:'command'},
{at:85,speaker:T("campaign.009"),text:T("campaign.048"),tone:'intel'},
{at:145,speaker:T("campaign.006"),text:T("campaign.049"),tone:'warning'},
{at:210,speaker:T("campaign.003"),text:T("campaign.050"),tone:'command'}]},
{id:'zero_protocol',name:T("campaign.000"),region:T("campaign.051"),type:'assault',label:T("campaign.052"),duration:T("campaign.053"),brief:T("campaign.054"),goal:T("campaign.055"),intel:T("campaign.056"),debrief:T("campaign.057"),credits:10000,tint:'dust',radio:[
{at:3,speaker:T("campaign.003"),text:T("campaign.058"),tone:'command'},
{at:40,speaker:T("campaign.009"),text:T("campaign.059"),tone:'intel'},
{at:95,speaker:T("campaign.006"),text:T("campaign.060"),tone:'warning'},
{at:180,speaker:T("campaign.003"),text:T("campaign.061"),tone:'command'},
{at:300,speaker:T("campaign.006"),text:T("campaign.062"),tone:'intel'}]}
];
function read(){try{const raw=JSON.parse(localStorage.getItem(key)||'{}'),done={};for(const m of missions){const t=Number(raw.completed?.[m.id]);if(Number.isFinite(t)&&t>0)done[m.id]=t;}return {completed:done};}catch{return {completed:{}};}}
function unlocked(index){return index===0||!!read().completed[missions[index-1]?.id];}
function complete(id,seconds){if(!missions.some(m=>m.id===id))return false;const p=read();p.completed[id]=Math.min(p.completed[id]||Infinity,Math.max(.1,seconds));try{localStorage.setItem(key,JSON.stringify(p));return true;}catch{return false;}}
window.AshCampaign={title,subtitle,synopsis,characters,missions,read,unlocked,complete};})();

