const defaultCourses=[
 {id:1,name:"Programozás alapjai",code:"PRG-101",day:1,start:"09:00",end:"11:00",room:"A-204",color:"blue"},
 {id:2,name:"Lineáris algebra",code:"MAT-220",day:2,start:"10:00",end:"12:00",room:"B-118",color:"purple"},
 {id:3,name:"Adatbázisrendszerek",code:"DB-204",day:3,start:"13:00",end:"15:00",room:"F-202",color:"orange"},
 {id:4,name:"Mesterséges intelligencia",code:"AI-310",day:4,start:"11:00",end:"13:00",room:"C-301",color:"green"},
 {id:5,name:"Angol szaknyelv",code:"ENG-105",day:5,start:"09:00",end:"10:30",room:"Ny-12",color:"pink"}
];
const palettes={blue:["#315bea","#edf2ff"],purple:["#7c4dcc","#f3edff"],orange:["#d97832","#fff1e5"],green:["#25886c","#e5f6ef"],pink:["#c95286","#fdeaf3"]};
const storageKey="uniplan-courses";
let courses=loadCourses();
function loadCourses(){try{const saved=JSON.parse(localStorage.getItem(storageKey));return Array.isArray(saved)?saved:defaultCourses}catch(_){return defaultCourses}}
function saveCourses(){localStorage.setItem(storageKey,JSON.stringify(courses))}
function minutes(time){const [h,m]=time.split(":").map(Number);return h*60+m}
function escapeHtml(value){const element=document.createElement("div");element.textContent=value||"";return element.innerHTML}
function buildGrid(){
 const grid=document.getElementById("schedule-grid");
 grid.querySelectorAll(".time-label,.grid-cell,.course-block").forEach(element=>element.remove());
 for(let hour=8;hour<=19;hour++){
  const label=document.createElement("div");label.className="time-label";label.style.gridRow=String(hour-7);label.textContent=`${hour}:00`;grid.appendChild(label);
  for(let day=1;day<=5;day++){const cell=document.createElement("div");cell.className="grid-cell";cell.style.gridColumn=String(day+1);cell.style.gridRow=String(hour-7);grid.appendChild(cell)}
 }
 courses.forEach(course=>{
  const start=minutes(course.start),end=minutes(course.end),[dark,light]=palettes[course.color]||palettes.blue;
  const block=document.createElement("article");block.className="course-block";block.style.gridColumn=String(Number(course.day)+1);
  block.style.gridRow=`${Math.floor((start-480)/60)+2}/${Math.floor((end-480)/60)+2}`;
  block.style.setProperty("--block-dark",dark);block.style.setProperty("--block-light",light);
  block.innerHTML=`<strong>${escapeHtml(course.name)}</strong><span>${escapeHtml(course.start)}–${escapeHtml(course.end)} · ${escapeHtml(course.room)}</span>`;
  grid.appendChild(block);
 });
}
function renderCourses(search=""){
 const list=document.getElementById("course-list"),query=search.trim().toLowerCase();list.innerHTML="";
 courses.filter(course=>`${course.name} ${course.code}`.toLowerCase().includes(query)).forEach(course=>{
  const [dark]=palettes[course.color]||palettes.blue,item=document.createElement("div");item.className="course-item active";item.style.setProperty("--course-color",dark);
  item.innerHTML=`<span class="course-color"></span><div><strong>${escapeHtml(course.name)}</strong><small>${escapeHtml(course.code)} · ${escapeHtml(course.room)}</small></div><button class="course-remove" type="button" data-id="${course.id}" aria-label="${escapeHtml(course.name)} törlése">×</button>`;
  list.appendChild(item);
 });
}
function hasConflict(candidate){return courses.some(course=>String(course.day)===String(candidate.day)&&minutes(candidate.start)<minutes(course.end)&&minutes(candidate.end)>minutes(course.start))}
const modal=document.getElementById("course-modal");
document.getElementById("open-course-modal").addEventListener("click",()=>modal.showModal());
document.getElementById("close-course-modal").addEventListener("click",()=>modal.close());
document.getElementById("course-form").addEventListener("submit",event=>{
 event.preventDefault();const form=event.currentTarget,data=Object.fromEntries(new FormData(form)),error=document.getElementById("form-error");
 if(minutes(data.end)<=minutes(data.start)){error.textContent="A befejezési időnek későbbinek kell lennie, mint a kezdésnek.";return}
 if(hasConflict(data)){error.textContent="Ebben az időpontban már van kurzus az órarendben.";return}
 courses.push({...data,id:Date.now()});saveCourses();renderCourses(document.getElementById("course-search").value);buildGrid();form.reset();error.textContent="";modal.close();
});
document.getElementById("course-list").addEventListener("click",event=>{
 const button=event.target.closest(".course-remove");if(!button)return;
 courses=courses.filter(course=>String(course.id)!==button.dataset.id);saveCourses();renderCourses(document.getElementById("course-search").value);buildGrid();
});
document.getElementById("course-search").addEventListener("input",event=>renderCourses(event.target.value));
document.getElementById("clear-schedule").addEventListener("click",()=>{courses=[];saveCourses();renderCourses();buildGrid();});
renderCourses();buildGrid();
