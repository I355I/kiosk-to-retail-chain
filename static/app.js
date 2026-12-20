const $ = id => document.getElementById(id)
const names = ['', 'Ларёк у дома', 'Магазин в центре', 'Точка в парке']
const stages = ['', 'Ларёк', 'Магазин', 'Сеть']
const specialties = {
 1:{icon:9, hint:'вечером', lot:2},
 2:{icon:10, hint:'утром', lot:4},
 3:{icon:11, hint:'в жару', lot:5}
}
const productIcon = g => icon(g.product===6?specialties[g.shop].icon:g.product)
const kinds = {buy:'Закупка', sale:'Продажа', auto:'Автозаказ', withdraw:'Вывод'}
const money = n => n.toLocaleString('ru-RU')+' ₽'
const signed = n => (n>0?'+':'')+n
const icon = i => `<canvas width="16" height="16" data-icon="${i}"></canvas>`
const options = arr => arr.map((v,i)=>`<option value="${i}">${v}</option>`).join('')
const button = (cmd,label,style='',extra='') => `<button data-cmd="${cmd}" class="${style}" ${extra}>${label}</button>`
let state, shop=1, tab='catalog', page=1, eventPage=1, busy=false, timer, version=0
sprite($('logo').getContext('2d'),6,4,4)
$('kind').innerHTML='<option value="">Все операции</option>'+Object.entries(kinds).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')

function paint(){
 document.querySelectorAll('[data-icon]').forEach(el=>sprite(el.getContext('2d'),+el.dataset.icon,3,3))
}
function notify(text,error=false){
 clearTimeout(timer)
 $('toast').hidden=false
 $('toast').className=error?'error':''
 $('toast').textContent=text
 timer=setTimeout(()=>$('toast').hidden=true,5000)
}
async function api(url,body){
 const res=await fetch('/'+url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const data=await res.json()
 if(!res.ok) throw Error(typeof data.detail==='string'?data.detail:'Проверьте значения полей')
 return data
}
async function act(action,params={}){
 if(busy)return
 busy=true
 try{
  const result=await api('play',{action,shop,...params})
  if(action==='invite'){
   const key='visitor-'+shop
   sessionStorage.setItem(key,(Number(sessionStorage.getItem(key)??-1)+1)%5)
  }
  if(action==='expand') shop=state.stage+1
  if(action==='simulate'||action==='close') $('end').value=''
  page=eventPage=1
  await refresh(action==='expand')
  notify(result.message)
 }catch(e){notify(e.message,true)}
 finally{busy=false}
}
function metric(label,value,id){
 return `<div class="metric">${icon(id)}<div><small>${label}</small><strong>${value}</strong></div></div>`
}
async function refresh(change=false){
 state=await api('state?shop='+shop)
 const {stage,cash,withdrawn,day,shops,visitor,goods,goal,sales,conditions:w}=state
 const symbols={heat:'☀',clear:w.phase===2?'☾':'☀',cloud:'☁',rain:'☂'}
 const next=w.phase===0?'До дня':'До вечера'
 $('metrics').innerHTML=metric('Общая касса',money(cash),7)+metric('Выведено всего',money(withdrawn),8)+
 button('withdraw','Вывести')+`<div class="day"><div>День ${day} · ${w.time}
 <small>${w.phase===2?'До закрытия вручную':next+' · приглашений '+w.remaining}</small></div>
 <div class="weather">${symbols[w.sky]} ${w.label} +${w.temp}°C<small>Завтра · ${w.tomorrow.toLowerCase()}</small></div>
 ${w.phase===2?'':button('advance',w.phase===0?'К дню →':'К вечеру →')}</div>`
 $('location').innerHTML=stage===1?'<b>● &nbsp;Ларёк у дома</b>':`<select id="shop" aria-label="Текущая точка">${options(names.slice(0,stage+1)).replace('<option value="0"></option>','')}</select>`
 if($('shop'))$('shop').value=shop
 const theme=specialties[shop], special=goods[6]
 drawStreet(shop,!!visitor,Number(sessionStorage.getItem('visitor-'+shop)),theme.icon,w)
 const boosted=w.frequency>w.base
 $('special').classList.toggle('boosted',boosted)
 $('special').innerHTML=`${productIcon(special)}<div class="grow"><b>${special.name} · ${special.stock} шт.</b>
 <small>${boosted?'↑ Спрос '+theme.hint+' · '+w.frequency+' из 10 вместо '+w.base:w.frequency+' из 10 покупателей · чаще '+theme.hint}</small></div>
 ${button('buy','+ Закупить · '+money(special.cost),'','data-id="6"')}`
 $('progress').innerHTML=`<div><small>Этап ${stage} из 3</small><h2>${stages[stage]}</h2></div>`+
 (goal?`<div class="grow"><div class="split"><b>До открытия ${stage===1?'магазина':'сети'}</b><b>${sales} / ${goal} продаж</b></div>
 <div class="bar"><div style="width:${Math.min(100,sales/goal*100)}%"></div></div></div>`+
 button('expand',stage===1?'Открыть магазин':'Открыть сеть','gold',sales<goal?'disabled':''):'<b>Все три точки открыты!</b>')
 const g=visitor&&goods[visitor.product]
 $('customer').innerHTML=`<div class="split"><h2>Покупатель</h2><span class="badge">${g?'Ждёт':'Нет очереди'}</span></div>
 <div class="order">${g?productIcon(g):icon(6)}<div><h2>${g?g.name+' × '+visitor.qty:'У прилавка тихо…'}</h2>
 <p>${g?'В наличии '+g.stock+' шт. · Заказ на '+money(g.price*visitor.qty):state.visits||goods[0].stock>=2?'Пригласите следующего покупателя':'Закупите молоко в таблице ниже и пригласите покупателя'}</p></div></div>
 ${g?'<div class="row">'+button('skip','Отпустить')+button('sale','Продать за '+money(g.price*visitor.qty),'gold grow')+'</div>':button('invite','Следующий покупатель →','gold wide')}
 <div class="split turnover"><span>Выручка точки за всё время</span><b>${money(shops[shop-1].revenue)}</b></div>`
 $('network').innerHTML=stage===1?'':shops.map(s=>button('switch',names[s.shop]+`<small>Товаров ${s.stock} · Молоко ${s.milk} шт. · ${money(s.revenue)}</small>`,shop===s.shop?'active':'','data-id='+s.shop)).join('')
 $('totals').textContent='На складе '+shops[shop-1].stock+' шт.'
 if(change||!$('branch').options.length){
   $('branch').innerHTML=options(['Вся сеть',...names.slice(1,stage+1)])
   $('branch').value=shop
 }
 if(!$('end').value)$('end').value=day
 if(change||!$('sku').options.length){
  const selected=$('sku').value
  $('sku').innerHTML=options(goods.map(g=>g.name))
  $('sku').value=selected||'0'
 }
 show(tab)
}
function catalog(){
 const rows=state.goods.filter(g=>g.name.toLowerCase().includes($('find').value.trim().toLowerCase())&&
 (!$('availability').value||!!g.stock===($('availability').value==='yes')))
 $('products').innerHTML=rows.map(g=>`<tr><td><b class="row">${productIcon(g)} ${g.name}</b></td>
 <td>${money(g.cost)}</td><td>${money(g.price)}</td><td><span class="badge ${g.stock?'green':''}">${g.stock} шт.</span></td>
 <td>${button('edit',g.threshold===null?'Настроить':'≤ '+g.threshold+' → '+g.next,'link','data-id='+g.product)}</td>
 <td>${button('buy','+ Закупить','','data-id='+g.product)}</td></tr>`).join('')||'<tr><td colspan="6">Товаров не найдено</td></tr>'
 paint()
}
function grid(headers,rows,p,hasNext,count=''){
 return `<div class="scroll"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
 <tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="9">Нет записей</td></tr>'}</tbody></table></div>
 <div class="tools">${button('prev','← Назад','',p===1?'disabled':'')} Стр. ${p} ${count} ${button('next','Далее →','',hasNext?'':'disabled')}</div>`
}
async function ledger(){
 const token=++version
 const params=new URLSearchParams({start:$('start').value,end:$('end').value,shop:$('branch').value,kind:$('kind').value,search:$('query').value,page})
 try{
  const r=await api('history?'+params)
  if(token!==version)return
  $('report').innerHTML=['Выручка','Расходы','Опер. результат','Выводы','Изменение кассы'].map((l,i)=>
   `<div><small>${l}</small><strong>${money([r.revenue,r.expenses,r.result,r.withdrawn,r.delta][i])}</strong></div>`).join('')
  $('entries').innerHTML=grid(['№','День','Точка','Операция','Товар','Кол-во','Цена','Δ запас','Δ касса'],
   r.rows.map(t=>[t.id,t.day,names[t.shop],kinds[t.kind],t.name||'—',t.name?t.qty:'—',t.name?money(t.price):'—',signed(t.units),money(t.amount)]),
   page,page*20<r.count,'· Записей '+r.count)
 }catch(e){if(token===version){$('report').textContent=e.message;$('entries').innerHTML=''}}
}
async function rules(){
 const g=state.goods[+$('sku').value]
 $('rule').innerHTML=`<form id="settings" class="tools"><label><input id="enabled" type="checkbox" ${g.threshold===null?'':'checked'}> Включён</label>
 <label>Порог <input id="limit" type="number" min="0" max="10000" required value="${g.threshold??2}"></label>
 <label>Базовая партия <input id="batch" type="number" min="1" max="100" required value="${g.batch}"></label>
 <button class="gold">Сохранить</button></form>
 <p>После продажи при остатке ≤ порога закажем всю партию, если хватит денег.</p>
 <div class="info"><b>Следующая партия по прогнозу · ${g.next} шт.</b>
 <p>Сегодня запросили ${g.signal} шт. · За прошлый день ${g.last_signal??'—'} шт. · Оценка ${g.previous??'—'} → ${g.estimate} шт./день</p>
 <p>При закрытии дня усредняем оценку и все запросы, включая отказы. Партия = база × оценка / 2, от 1 до 100 шт.</p>
 ${button('reset','Сбросить прогнозы всех точек')}</div>`
 $('settings').onsubmit=e=>{e.preventDefault();act('rule',{product:g.product,threshold:$('enabled').checked?+$('limit').value:null,qty:+$('batch').value})}
 const token=++version
 const rows=await api('events?shop='+shop+'&page='+eventPage)
 if(token===version)$('events').innerHTML=grid(['День','Точка','Товар','Остаток ≤ порога','Партия','Результат','Новый остаток'],
 rows.slice(0,20).map(t=>[t.day,names[t.shop],state.goods[t.product].name,t.stock+' ≤ '+t.threshold,t.batch,t.reason,t.stock+t.ordered]),eventPage,rows.length>20)
}
function show(next){
 tab=next
 document.querySelectorAll('[data-tab]').forEach(b=>{
   $(b.dataset.tab).hidden=b.dataset.tab!==tab
   b.classList.toggle('active',b.dataset.tab===tab)
 })
 if(tab==='catalog')catalog()
 else if(tab==='ledger')ledger()
 else rules().catch(e=>notify(e.message,true))
 paint()
}
function promptAction(action,id){
 const g=state.goods[id]
 const [title,label,value,max,ok]={
  buy:['Закупка · '+g?.name,'Количество',id===6?specialties[shop].lot:10,1000000,'Закупить'],
  withdraw:['Вывод владельцу','Сумма, ₽',100,1000000,'Вывести'],
  simulate:['Симуляция · seed 42','Дней (1–60)',30,60,'Запустить'],
  reset:['Сбросить прогнозы?','','',0,'Сбросить'],
  close:['Завершить день?','','',0,'Завершить']
 }[action]
 $('fields').innerHTML=`<h2>${title}</h2>`+(max?`<label>${label} <input id="qty" type="number" required min="1" max="${max}" value="${value}"></label>`:'')+'<p id="hint"></p>'
 const hint=()=>{
  $('hint').textContent=action==='buy'?money(g.cost)+' за штуку · Итого '+money(g.cost*+$('qty').value):
   action==='simulate'?'40 покупателей в день на точку. С 4-го дня молоко спрашивают в 10 раз чаще. При дефиците симулятор закупает до 8 шт.':
   action==='reset'?'Оценки вернутся к 2. Остатки, правила и операции сохранятся.':
   action==='close'?'Покупатели уйдут со всех точек. Прогнозы обновятся.':'Доступно '+money(state.cash)
 }
 hint()
 if(max)$('qty').oninput=hint
 $('ok').textContent=ok
 $('form').onsubmit=e=>{e.preventDefault();$('modal').close();act(action,max?{qty:+$('qty').value,product:id||0}:{})}
 $('modal').showModal()
 if(max)$('qty').select()
}
async function switchShop(id){
 if(busy)return
 busy=true
 shop=id;page=eventPage=1
 try{await refresh(true)}
 catch(e){notify(e.message,true)}
 finally{busy=false}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||busy)return
 const {tab:target,cmd}=b.dataset,id=+b.dataset.id
 if(target)show(target)
 else if(cmd==='switch')switchShop(id)
 else if(cmd==='edit'){$('sku').value=id;show('auto')}
 else if(['withdraw','buy','reset'].includes(cmd))promptAction(cmd,id)
 else if(cmd==='next'||cmd==='prev'){
   const step=cmd==='next'?1:-1
   if(tab==='ledger')page+=step
   else eventPage+=step
   show(tab)
 }else if(cmd)act(cmd)
})
$('sim').onclick=()=>promptAction('simulate')
$('closeDay').onclick=()=>promptAction('close')
$('cancel').onclick=()=>$('modal').close()
document.addEventListener('change',e=>{if(e.target.id==='shop')switchShop(+e.target.value)})
for(const id of ['start','end','branch','query','kind'])$(id).oninput=()=>{page=1;ledger()}
$('find').oninput=$('availability').onchange=catalog
$('sku').onchange=()=>show('auto')
refresh().catch(e=>notify(e.message,true))
