'use strict';
const UI={
 toast(message,type='success'){const el=document.createElement('div');el.className=`toast ${type==='error'?'error':''}`;el.textContent=message;document.getElementById('toastRegion').append(el);setTimeout(()=>el.remove(),4200);},
 progress(value,label){const area=document.getElementById('progressArea');area.hidden=false;document.getElementById('progressBar').style.width=`${value}%`;document.getElementById('progressPercent').textContent=`${value}%`;document.getElementById('progressLabel').textContent=label;},
 renderFile(item){
  const row=document.createElement('article');row.className='file-card v2-file-card';row.dataset.itemId=item.id;const thumb=document.createElement('img');thumb.className='queue-thumb';thumb.src=item.preview;thumb.alt=`Original thumbnail of ${item.file.name}`;
  const info=document.createElement('div');info.className='file-info';const name=document.createElement('div');name.className='file-name';name.textContent=item.file.name;
  const meta=document.createElement('div');meta.className='file-meta';meta.textContent=`Original ${Utils.formatBytes(item.file.size)} · ${item.width} × ${item.height}`;
  const status=document.createElement('div');status.className='file-status'+(item.error?' error':item.processing?' processing':'');status.textContent=item.error|| (item.result?`${Utils.formatBytes(item.result.blob.size)} · ${item.savings>=0?`${item.percent}% smaller`:`${item.percent}% larger`} · ${item.result.width} × ${item.result.height}`:item.processing?`Processing… ${Math.round(item.progress||0)}%`:'Ready to compress');info.append(name,meta,status);
  const actions=document.createElement('div');actions.className='file-actions';
  if(item.result){const dl=document.createElement('button');dl.className='mini-btn download-one';dl.textContent=window.App.isDownloaded(item.id)?'↻ Download again':'↓ Download';dl.setAttribute('aria-label',`Download compressed ${item.file.name}`);dl.addEventListener('click',()=>{try{Utils.saveBlob(item.result.blob,item.outputName,item.result.type,item.outputSize);window.App.markDownloaded(item.id);dl.textContent='↻ Download again';UI.toast(`Downloading ${item.outputName}`);}catch(e){UI.toast(e.message,'error');}});actions.append(dl);}
  if(item.result && item.result.type!=='application/pdf'){const zoom=document.createElement('button');zoom.className='mini-btn';zoom.textContent='⌕ Compare';zoom.addEventListener('click',()=>window.App.openPreview(item.id));actions.append(zoom);}
  if(item.error){const retry=document.createElement('button');retry.className='mini-btn';retry.textContent='↻ Retry';retry.addEventListener('click',()=>window.App.retry(item.id));actions.append(retry);}
  const remove=document.createElement('button');remove.className='mini-btn remove-btn';remove.textContent='×';remove.title='Remove image';remove.setAttribute('aria-label',`Remove ${item.file.name}`);remove.disabled=window.App.isBusy();remove.addEventListener('click',()=>window.App.remove(item.id));actions.append(remove);
  row.append(thumb,info,actions);
  if(item.result && item.result.type!=='application/pdf'){const compare=document.createElement('div');compare.className='compare-card';const stage=document.createElement('div');stage.className='compare-stage';stage.style.aspectRatio=`${item.width}/${item.height}`;
   const original=document.createElement('img');original.src=item.preview;original.alt=`Original ${item.file.name}`;original.className='compare-original';
   const after=document.createElement('img');after.src=item.resultUrl;after.alt=`Compressed ${item.file.name}`;after.className='compare-after';after.style.clipPath='inset(0 50% 0 0)';
   const line=document.createElement('div');line.className='compare-line';line.style.left='50%';const handle=document.createElement('div');handle.className='compare-handle';handle.textContent='↔';line.append(handle);
   const labels=document.createElement('div');labels.className='compare-labels';labels.innerHTML='<span>ORIGINAL</span><span>COMPRESSED</span>';const position=document.createElement('div');position.className='compare-position';position.textContent='50%';
   const range=document.createElement('input');range.className='compare-range';range.type='range';range.min='0';range.max='100';range.value='50';range.setAttribute('aria-label',`Comparison position for ${item.file.name}`);
   const update=()=>{const v=+range.value;after.style.clipPath=`inset(0 ${100-v}% 0 0)`;line.style.left=`${v}%`;position.textContent=`${v}%`;};range.addEventListener('input',update);stage.append(original,after,line,labels,position,range);compare.append(stage);row.append(compare);
   const stats=document.createElement('div');stats.className='file-analytics';const target=item.result.target?`Target ${Utils.formatBytes(item.result.target)} · ${item.result.achieved?'Target Achieved':`Target size could not be reached. Best achievable size: ${Utils.formatBytes(item.result.blob.size)}.`}`:'Target not used';const savingText=item.savings>=0?`${Utils.formatBytes(item.savings)} saved`:`${Utils.formatBytes(-item.savings)} larger`;stats.textContent=`Original ${Utils.formatBytes(item.file.size)} · Actual output ${Utils.formatBytes(item.result.blob.size)} · ${savingText} · ${item.result.type.toUpperCase()} · ${target}${item.result.note?' · '+item.result.note:''}`;row.append(stats);
  }
  return row;
 }
};
