import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

type Line = { depth: number; cells: string[] };
const green='#007245', dark='#073e33', red='#b13635', gray='#536864';

export async function exportDre(rows:Line[], columns:string[], year:number, month:string, shares:boolean) {
  const n=columns.length;
  const wide=shares && n>8;
  const pdf=new jsPDF({orientation:'landscape',unit:'pt',format:wide?'a3':'a4',compress:true});
  pdf.setProperties({title:'DRE Gerencial'});
  const logo=new Uint8Array(await (await fetch('/mandato.png')).arrayBuffer());
  const {width,height}=pdf.internal.pageSize;
  const labelWidth=wide?145:126;
  const step=(width-48-labelWidth)/n;
  const shareWidth=shares?Math.min(36,step*.36):0;
  const head=['Descrição',...columns.flatMap((name,i)=> {
    const text=i===n-1?'Total':name;
    return shares?[text,'%']:[text];
  })];
  const isPercent=(i:number)=>shares && i>0 && i%2===0;
  const widths=head.map((_,i)=>!i?labelWidth:isPercent(i)?shareWidth:step-shareWidth);
  autoTable(pdf,{
    head:[head],body:rows.map(r=>r.cells.length===1?[{content:r.cells[0],colSpan:head.length}]:r.cells),
    theme:'plain',margin:{left:24,right:24,top:82,bottom:52},rowPageBreak:'avoid',
    styles:{font:'helvetica',fontSize:9,halign:'right',valign:'middle',cellPadding:3,minCellHeight:26},
    headStyles:{fillColor:dark,textColor:'#ffffff',fontStyle:'bold'},
    columnStyles:Object.fromEntries(widths.map((cellWidth,i)=>[i,{cellWidth}])),
    didParseCell({cell,column,row,section}){
      const i=column.index, style=cell.styles;
      const last=i>=head.length-(shares?2:1);
      if(!i)style.halign='left';
      if(section==='head'){
        if(last)style.fillColor=green;
        return;
      }
      const {depth,cells}=rows[row.index];
      const title=cells[0], text=cells[i]||'';
      const final=row.index===rows.length-1;
      if(!depth||last)style.fontStyle='bold';
      style.fillColor=final?(last?green:dark):depth===2?'#f4f8f7':depth?'#ffffff':
        title==='Receitas'?'#def5e9':title==='Despesas'?'#fdecea':'#eaf2f0';
      style.textColor=final?'#ffffff':isPercent(i)?gray:!i?
        (depth?gray:title==='Receitas'?green:title==='Despesas'?red:dark):
        text.startsWith('(')?red:text==='0,00'?gray:row.index===0?dark:green;
      style.lineWidth={bottom:0.4,left:last&&!isPercent(i)?0.5:0};
      style.lineColor='#cfdfd9';
      if(!i)style.cellPadding={left:8+depth*10,right:4,top:5,bottom:5};
      else {
        pdf.setFont('helvetica',style.fontStyle);
        style.fontSize=Math.min(isPercent(i)?7.5:9,(widths[i]-7)/pdf.getStringUnitWidth(text));
      }
    }
  });
  const pages=pdf.getNumberOfPages();
  for(let i=1;i<=pages;i++){
    pdf.setPage(i);
    pdf.setFillColor('#039255').rect(0,0,width,4,'F');
    pdf.setFillColor('#fc6001').rect(0,0,143,4,'F');
    pdf.addImage(logo,'PNG',26,24,40,40);
    pdf.setFont('helvetica','bold').setFontSize(24).setTextColor(dark).text('DRE Gerencial',79,53);
    const range=n===2?'Janeiro':'Janeiro a '+month.toLowerCase();
    pdf.setFontSize(12).text(range+' de '+year,width-24,39,{align:'right'});
    pdf.setFont('helvetica','normal').setFontSize(9).setTextColor(gray)
      .text('Realizado   /   Valores em R$'+(shares?'   /   Participação em %':''),width-24,56,{align:'right'});
    pdf.setDrawColor('#cfdfd9').line(24,height-40,width-24,height-40);
    pdf.setFillColor('#fc6001').rect(24,height-41,42,2,'F');
    pdf.setFontSize(8).text('Gerado em '+new Date().toLocaleString('pt-BR')+'   ·   Valores negativos entre parênteses.',24,height-22);
    pdf.text('Página '+i+' de '+pages,width-24,height-22,{align:'right'});
  }
  pdf.save('DRE_Gerencial_'+year+'_Jan-'+columns[n-2]+(shares?'_Percentual':'')+'.pdf');
}
