import sys, random, datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule

sample = sys.argv[1] == 'sample'
out = sys.argv[2]
F = 'Arial'
NAVY = '1F3864'
hdr_font = Font(name=F, bold=True, color='FFFFFF', size=10)
hdr_fill = PatternFill('solid', fgColor=NAVY)
inp_fill = PatternFill('solid', fgColor='FFF2CC')
base = Font(name=F, size=10)
bold = Font(name=F, size=10, bold=True)
title = Font(name=F, size=16, bold=True, color=NAVY)
sub = Font(name=F, size=12, bold=True, color=NAVY)
TIME = '[h]:mm:ss'

wb = Workbook()
# ---------- Resultat (results)
ws = wb.active; ws.title = 'Resultat'
heads = ['Datum','Distans','Plac','Namn','Sim','T1','Cykel','T2','Löp','Totalt','Status']
ws.append(heads)
for c in ws[1]:
    c.font = hdr_font; c.fill = hdr_fill; c.alignment = Alignment(horizontal='center', vertical='center')
ws.row_dimensions[1].height = 22
ws.freeze_panes = 'A2'
for col, w in zip('ABCDEFGHIJK', [12,14,7,22,10,9,10,9,10,11,9]):
    ws.column_dimensions[col].width = w
N = 1501
for r in range(2, N+1):
    for col in 'ABCDEFGHIJK':
        ws[f'{col}{r}'].font = base
    ws[f'A{r}'].number_format = 'yyyy-mm-dd'
    for col in 'EFGHIJ':
        ws[f'{col}{r}'].number_format = TIME
ws.conditional_formatting.add('A2:K1501', FormulaRule(formula=['AND($D2<>"",MOD(ROW(),2)=0)'], fill=PatternFill('solid', bgColor='EEF2F8', fgColor='EEF2F8')))
ws.conditional_formatting.add('A2:K1501', FormulaRule(formula=['$K2="DNF"'], font=Font(color='7F7F7F', italic=True)))

if sample:
    random.seed(4)
    names = ['Anna Berg','Erik Lund','Maja Holm','Olle Nyström','Sara Ek','Johan Aronsson','Lisa Sand']
    dates = [datetime.date(2027,6,9), datetime.date(2027,6,16), datetime.date(2027,6,23)]
    r = 2
    for di, d in enumerate(dates):
        for dist, k in (('Supersprint',1),('Sprint',2)):
            pool = names[:4] if dist=='Sprint' else names[4:]+names[:1]
            if di==1 and dist=='Sprint': pool = names[:3]
            rows=[]
            for n in pool:
                f = {'Anna Berg':0.95,'Erik Lund':1.0,'Maja Holm':1.08,'Olle Nyström':1.15,'Sara Ek':1.02,'Johan Aronsson':1.1,'Lisa Sand':1.2}[n]
                swim=int(k*330*f*random.uniform(.96,1.04)); t1=int(60*random.uniform(.9,1.2)); bike=int(k*900*f*random.uniform(.96,1.04)); t2=int(45*random.uniform(.9,1.2)); run=int(k*620*f*random.uniform(.96,1.04))
                rows.append([n,swim,t1,bike,t2,run,swim+t1+bike+t2+run])
            dnf = (di==2 and dist=='Sprint')
            rows.sort(key=lambda x:x[-1])
            for i,x in enumerate(rows):
                if dnf and i==len(rows)-1:
                    vals=[d,dist,None,x[0],x[1]/86400,x[2]/86400,x[3]/86400,None,None,None,'DNF']
                else:
                    vals=[d,dist,i+1,x[0]]+[s/86400 for s in x[1:]]+['Mål']
                for ci,v in enumerate(vals):
                    ws.cell(row=r,column=ci+1,value=v)
                r+=1


# helper columns L:W (prefilled formulas)
Yc = 'Topplistor!$B$3'; Dc = 'Topplistor!$B$4'
hh = ['År','Poäng','Cup-nyckel','Totalt-nyckel','Sim-nyckel','Cykel-nyckel','Löp-nyckel','Rekord-nyckel','Totalt (tid)','Sim (tid)','Cykel (tid)','Löp (tid)']
for i,h in enumerate(hh):
    c = ws.cell(row=1, column=12+i, value=h); c.font = Font(name=F, bold=True, size=9, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='7F7F7F'); c.alignment = Alignment(horizontal='center')
def fast(col, r, with_year=True):
    y = f'$L{r}={Yc},' if with_year else ''
    yc = f'$L$2:$L${N},$L{r},' if with_year else ''
    yc2 = f'$L$2:$L{r},$L{r},' if with_year else ''
    cond = f'AND($K{r}="Mål",{y}$B{r}={Dc},ISNUMBER(${col}{r}))'
    best = f'COUNTIFS($D$2:$D${N},$D{r},$B$2:$B${N},$B{r},{yc}$K$2:$K${N},"Mål",${col}$2:${col}${N},"<"&${col}{r})=0'
    first = f'COUNTIFS($D$2:$D{r},$D{r},$B$2:$B{r},$B{r},{yc2}$K$2:$K{r},"Mål",${col}$2:${col}{r},${col}{r})=1'
    return f'=IF({cond},IF(AND({best},{first}),${col}{r}+ROW()/1000000000,""),"")'
for r in range(2, N+1):
    ws[f'L{r}'] = f'=IF(ISNUMBER($A{r}),YEAR($A{r}),IFERROR(YEAR(DATEVALUE($A{r})),""))'
    for tc,sc in (('T','J'),('U','E'),('V','G'),('W','I')):
        ws[f'{tc}{r}'] = f'=IF($D{r}="","",IF(ISNUMBER({sc}{r}),{sc}{r},IFERROR((VALUE(LEFT({sc}{r},FIND(":",{sc}{r})-1))*3600+VALUE(MID({sc}{r},FIND(":",{sc}{r})+1,2))*60+VALUE(RIGHT({sc}{r},2)))/86400,"")))'
        ws[f'{tc}{r}'].number_format = TIME
    ws[f'M{r}'] = f'=IF($D{r}="","",Regler!$B$4+IF($K{r}="Mål",IF($C{r}=1,Regler!$B$5,IF($C{r}=2,Regler!$B$6,IF($C{r}=3,Regler!$B$7,0))),0))'
    # The cup counts one distance at a time. Olympisk is only the club championship.
    mine = f'$D$2:$D${N},$D{r},$L$2:$L${N},$L{r},$B$2:$B${N},$B{r}'
    ws[f'N{r}'] = (f'=IF(OR($D{r}="",$L{r}<>{Yc},$B{r}<>{Dc},$B{r}="Olympisk"),"",'
                   f'IF(COUNTIFS($D$2:$D{r},$D{r},$L$2:$L{r},$L{r},$B$2:$B{r},$B{r})=1,'
                   f'SUMIFS($M$2:$M${N},{mine})'
                   f'+COUNTIFS({mine},$C$2:$C${N},1,$K$2:$K${N},"Mål")/100'
                   f'+COUNTIFS({mine})/10000-ROW()/10000000,""))')
    ws[f'O{r}'] = fast('T', r); ws[f'P{r}'] = fast('U', r); ws[f'Q{r}'] = fast('V', r); ws[f'R{r}'] = fast('W', r)
    ws[f'S{r}'] = fast('T', r, with_year=False)
    for col in 'LMNOPQRSTUVW':
        ws[f'{col}{r}'].font = Font(name=F, size=8, color='7F7F7F')
for col in 'LMNOPQRSTUVW':
    ws.column_dimensions[col].width = 11
ws.column_dimensions.group('L','W', outline_level=1, hidden=False)
ws['Y1'] = 'Kolumn L till W räknas ut automatiskt och används av Topplistor. Klistra bara in i kolumn A till K.'
ws['Y1'].font = Font(name=F, size=9, italic=True, color='595959')

# ---------- Regler (rules)
rg = wb.create_sheet('Regler')
rg['A1'] = 'Regler och inmatning'; rg['A1'].font = title
rg['A3'] = 'Cup-poäng'; rg['A3'].font = sub
rg['A4'] = 'Grundpoäng, alla som startar (även DNF)'; rg['B4'] = 10
rg['A5'] = 'Tillägg för seger'; rg['B5'] = 3
rg['A6'] = 'Tillägg för andraplats'; rg['B6'] = 2
rg['A7'] = 'Tillägg för tredjeplats'; rg['B7'] = 1
rg['C4'] = 'Poäng per start: 13 / 12 / 11 för plats 1 / 2 / 3, 10 för övriga startande. Placering räknas per distans. Ändra de gula cellerna om ni vill ha en annan skala.'
for r in range(4,8):
    rg[f'B{r}'].fill = inp_fill; rg[f'B{r}'].font = Font(name=F, size=10, color='0000FF', bold=True); rg[f'B{r}'].alignment = Alignment(horizontal='center')
rg['A9'] = 'Så fyller ni i'; rg['A9'].font = sub
steps = [
 'Tidtagningsappen: tryck "Kopiera till Kalkyl" när tävlingen är klar.',
 'Klistra in i första lediga rad längst ned i fliken Resultat, kolumn A. Appen lägger med datum och distans.',
 'En rad per start. Status är Mål eller DNF. Plac är tom för DNF.',
 'Topplistorna räknas om av sig själva. Välj år och distans högst upp i fliken Topplistor.',
 'Rätta fel direkt i Resultat. Tider skrivs som t.ex. 0:58:12 (timmar:minuter:sekunder).',
 'Dela länken till filen i Facebookgruppen med behörigheten Visa (alla med länken).',
]
for i,s in enumerate(steps):
    rg[f'A{10+i}'] = f'{i+1}. {s}'
for row in rg.iter_rows(min_row=3, max_row=16):
    for c in row:
        if c.font == Font(): c.font = base
for r in list(range(4,8))+list(range(10,16)):
    rg[f'A{r}'].font = base
rg['C4'].font = Font(name=F, size=9, color='595959')
rg.column_dimensions['A'].width = 44; rg.column_dimensions['B'].width = 9; rg.column_dimensions['C'].width = 80

# ---------- Topplistor (leaderboards)
tp = wb.create_sheet('Topplistor', 0)
tp.sheet_view.showGridLines = False
tp['A1'] = 'SLK Triathlon & Swimrun'; tp['A1'].font = title
tp['A2'] = 'Topplistor räknas automatiskt från fliken Resultat.'; tp['A2'].font = Font(name=F, size=9, color='595959')
tp['A3'] = 'År'; tp['B3'] = 2027
tp['A4'] = 'Distans'; tp['B4'] = 'Supersprint'
for a in ('A3','A4'): tp[a].font = bold
for b in ('B3','B4'):
    tp[b].fill = inp_fill; tp[b].font = Font(name=F, size=11, bold=True, color='0000FF'); tp[b].alignment = Alignment(horizontal='center')
tp['C3'] = '← välj år'; tp['C4'] = '← välj distans (gäller alla listor)'
for a in ('C3','C4'): tp[a].font = Font(name=F, size=9, color='595959')
dv = DataValidation(type='list', formula1='"2027,2028,2029,2030,2031,2032"', allow_blank=False); tp.add_data_validation(dv); dv.add('B3')
dv2 = DataValidation(type='list', formula1='"Supersprint,Sprint,Olympisk"', allow_blank=False); tp.add_data_validation(dv2); dv2.add('B4')

def head(cell, text):
    tp[cell] = text; tp[cell].font = sub
def th(row, cols, labels):
    for c,l in zip(cols, labels):
        x = tp[f'{c}{row}']; x.value = l; x.font = hdr_font; x.fill = hdr_fill; x.alignment = Alignment(horizontal='center')


R_ = f'$2:${N}'
def rr(col): return f'Resultat!${col}$2:${col}${N}'
head('A6', '=IF(B4="Olympisk","Olympisk räknas inte i cupen","Cupställning "&B4&" "&B3)')
th(7, 'ABCDEFG', ['Plac','Namn','Starter','Segrar','Andra','Tredje','Poäng'])
for r in range(8,23):
    k = r-7
    mine = f'{rr("D")},B{r},{rr("L")},$B$3,{rr("B")},$B$4'
    tp[f'B{r}'] = f'=IFERROR(INDEX({rr("D")},MATCH(LARGE({rr("N")},{k}),{rr("N")},0)),"")'
    tp[f'A{r}'] = f'=IF(B{r}="","",{k})'
    tp[f'C{r}'] = f'=IF(B{r}="","",COUNTIFS({mine}))'
    for col,pl in (('D',1),('E',2),('F',3)):
        tp[f'{col}{r}'] = f'=IF(B{r}="","",COUNTIFS({mine},{rr("C")},{pl},{rr("K")},"Mål"))'
    tp[f'G{r}'] = f'=IF(B{r}="","",SUMIFS({rr("M")},{mine}))'
    for col in 'ABCDEFG': tp[f'{col}{r}'].font = base
    tp[f'G{r}'].font = bold
    for col in 'ACDEFG': tp[f'{col}{r}'].alignment = Alignment(horizontal='center')

def best(keycol, timecol, c0, row0, with_year=False):
    cols = [chr(ord(c0)+i) for i in range(3)]
    th(row0+1, cols, ['Plac','Namn','Tid'])
    for i in range(10):
        r = row0+2+i; k = i+1
        m = f'MATCH(SMALL({rr(keycol)},{k}),{rr(keycol)},0)'
        tp[f'{cols[1]}{r}'] = f'=IFERROR(INDEX({rr("D")},{m}),"")'
        tp[f'{cols[0]}{r}'] = f'=IF({cols[1]}{r}="","",{k})'
        tp[f'{cols[2]}{r}'] = f'=IFERROR(INDEX({rr(timecol)},{m}),"")'
        tp[f'{cols[0]}{r}'].alignment = Alignment(horizontal='center')
        tp[f'{cols[2]}{r}'].alignment = Alignment(horizontal='center')
        tp[f'{cols[2]}{r}'].number_format = TIME
        for cc in cols: tp[f'{cc}{r}'].font = base
        tp[f'{cols[2]}{row0+2}'].font = bold
    if with_year:
        d = chr(ord(c0)+3)
        th(row0+1, [d], ['År'])
        for i in range(10):
            r = row0+2+i
            tp[f'{d}{r}'] = f'=IFERROR(INDEX({rr("L")},MATCH(SMALL({rr(keycol)},{i+1}),{rr(keycol)},0)),"")'
            tp[f'{d}{r}'].font = base; tp[f'{d}{r}'].alignment = Alignment(horizontal='center')

head('A25', '="Snabbast per gren, "&B4&" "&B3&" (bästa tid per person)"')
for c0, keycol, tcol, lab in (('A','O','T','Totalt'),('E','P','U','Sim'),('I','Q','V','Cykel'),('M','R','W','Löp')):
    tp[f'{c0}26'] = lab; tp[f'{c0}26'].font = Font(name=F, size=10, bold=True, color=NAVY)
    best(keycol, tcol, c0, 26)
head('A41', '="Rekord genom tiderna, "&B4&" (bästa totaltid per person, alla år)"')
best('S', 'T', 'A', 41, with_year=True)
for col,w in zip('ABCDEFGHIJKLMNO',[8,22,10,3,8,22,10,3,8,22,10,3,8,22,10]):
    tp.column_dimensions[col].width = w
tp.column_dimensions['D'].width = 9
tp.column_dimensions['H'].width = 9
tp.column_dimensions['L'].width = 9
wb.move_sheet('Resultat', offset=0)
wb._sheets = [wb['Topplistor'], wb['Resultat'], wb['Regler']]
wb.save(out)
