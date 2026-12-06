import os

for filename in ['node_modules/@simahfud/klinecharts-pro/dist/klinecharts-pro.js', 'node_modules/@simahfud/klinecharts-pro/dist/klinecharts-pro.umd.js']:
    if not os.path.exists(filename):
        continue
    with open(filename, 'r', encoding='utf-8') as f:
        code = f.read()

    # 1. Timezone in RA(t)
    old_ra = '{ key: "Asia/Ashkhabad", text: $("ashkhabad", t) },'
    new_ra = '{ key: "Asia/Ashkhabad", text: $("ashkhabad", t) },\n    { key: "Asia/Kolkata", text: "(UTC+5:30) Kolkata" },'
    if old_ra in code and 'key: "Asia/Kolkata"' not in code:
        code = code.replace(old_ra, new_ra)
        print(f"[{filename}] Patched RA timezone list!")

    # 2. Timezone in ys
    old_ys = 'case "Asia/Ashkhabad":\n      return $("ashkhabad", e);'
    new_ys = 'case "Asia/Ashkhabad":\n      return $("ashkhabad", e);\n    case "Asia/Kolkata":\n      return "(UTC+5:30) Kolkata";'
    if old_ys in code and 'case "Asia/Kolkata":' not in code:
        code = code.replace(old_ys, new_ys)
        print(f"[{filename}] Patched ys timezone formatter!")

    # 3. Pine compile ready()
    old_compile = 'this.injectSyminfo(i);\n      const r = await i.run(e)'
    new_compile = 'this.injectSyminfo(i);\n      await i.ready();\n      const r = await i.run(e)'
    if old_compile in code:
        code = code.replace(old_compile, new_compile)
        print(f"[{filename}] Patched Pine compile ready()!")

    # 4. Pine calc ready()
    old_calc = 'basecurrency: "USD"\n        };\n        const m = await d.run(n)'
    new_calc = 'basecurrency: "USD"\n        };\n        await d.ready();\n        const m = await d.run(n)'
    if old_calc in code:
        code = code.replace(old_calc, new_calc)
        print(f"[{filename}] Patched Pine calc ready()!")

    # 5. Bar Replay Drag Lock - stepForward calls this._applyData(true)
    old_step_js = 'this._playbackIndex < this._fullData.length - 1 && (this._playbackIndex++, this._applyData(),'
    new_step_js = 'this._playbackIndex < this._fullData.length - 1 && (this._playbackIndex++, this._applyData(true),'
    if old_step_js in code:
        code = code.replace(old_step_js, new_step_js)
        print(f"[{filename}] Patched stepForward() to pass true!")

    old_step_umd = 'this._playbackIndex<this._fullData.length-1&&(this._playbackIndex++,this._applyData(),'
    new_step_umd = 'this._playbackIndex<this._fullData.length-1&&(this._playbackIndex++,this._applyData(true),'
    if old_step_umd in code:
        code = code.replace(old_step_umd, new_step_umd)
        print(f"[{filename}] Patched stepForward() UMD to pass true!")

    # 6. Bar Replay Drag Lock - _applyData preserves user pan / drag position
    old_apply_js = '''  _applyData() {
    const e = this._fullData.slice(0, this._playbackIndex + 1);
    this._chart.applyNewData(e);
  }'''
    new_apply_js = '''  _applyData(isForward = false) {
    if (!this._chart) return;
    const currentBar = this._fullData[this._playbackIndex];
    if (isForward && currentBar) {
      this._chart.updateData(currentBar);
      return;
    }
    let prevDiff = null;
    try {
      if (this._chart._chartStore && this._chart._chartStore.getTimeScaleStore) {
        prevDiff = this._chart._chartStore.getTimeScaleStore().getLastBarRightSideDiffBarCount();
      }
    } catch (_) {}
    const e = this._fullData.slice(0, this._playbackIndex + 1);
    this._chart.applyNewData(e);
    if (prevDiff !== null) {
      try {
        const tsStore = this._chart._chartStore.getTimeScaleStore();
        tsStore.setLastBarRightSideDiffBarCount(prevDiff);
        if (this._chart.adjustPaneViewport) {
          this._chart.adjustPaneViewport(false, true, true, true);
        } else if (this._chart.getChart) {
          this._chart.getChart().adjustPaneViewport(false, true, true, true);
        }
      } catch (_) {}
    }
  }'''
    if old_apply_js in code:
        code = code.replace(old_apply_js, new_apply_js)
        print(f"[{filename}] Patched _applyData() JS!")

    old_apply_umd = '_applyData(){const e=this._fullData.slice(0,this._playbackIndex+1);this._chart.applyNewData(e)}'
    new_apply_umd = '_applyData(isForward){if(!this._chart)return;const currentBar=this._fullData[this._playbackIndex];if(isForward&&currentBar){this._chart.updateData(currentBar);return;}let prevDiff=null;try{if(this._chart._chartStore&&this._chart._chartStore.getTimeScaleStore){prevDiff=this._chart._chartStore.getTimeScaleStore().getLastBarRightSideDiffBarCount()}}catch(_){}const e=this._fullData.slice(0,this._playbackIndex+1);this._chart.applyNewData(e);if(prevDiff!==null){try{const ts=this._chart._chartStore.getTimeScaleStore();ts.setLastBarRightSideDiffBarCount(prevDiff);if(this._chart.adjustPaneViewport){this._chart.adjustPaneViewport(!1,!0,!0,!0)}else if(this._chart.getChart){this._chart.getChart().adjustPaneViewport(!1,!0,!0,!0)}}catch(_){}}}'
    if old_apply_umd in code:
        code = code.replace(old_apply_umd, new_apply_umd)
        print(f"[{filename}] Patched _applyData() UMD!")

    # 7. Toolbar onSettingClick callback passthrough
    old_setting_js = '''    onSettingClick: () => {
      W((E) => !E);
    },'''
    new_setting_js = '''    onSettingClick: () => {
      t.onSettingClick ? t.onSettingClick() : W((E) => !E);
    },'''
    if old_setting_js in code:
        code = code.replace(old_setting_js, new_setting_js)
        print(f"[{filename}] Patched onSettingClick JS!")

    old_setting_umd = 'onSettingClick:()=>{W(k=>!k)}'
    new_setting_umd = 'onSettingClick:()=>{t.onSettingClick?t.onSettingClick():W(k=>!k)}'
    if old_setting_umd in code:
        code = code.replace(old_setting_umd, new_setting_umd)
        print(f"[{filename}] Patched onSettingClick UMD!")

    # 8. KLineChartPro options passthrough for onSettingClick
    old_xu_js = '''      get onLayoutClick() {
        return e.onLayoutClick;
      }'''
    new_xu_js = '''      get onLayoutClick() {
        return e.onLayoutClick;
      },
      get onSettingClick() {
        return e.onSettingClick;
      }'''
    if old_xu_js in code and 'get onSettingClick()' not in code:
        code = code.replace(old_xu_js, new_xu_js)
        print(f"[{filename}] Patched XU options passthrough with onSettingClick JS!")

    old_xu_umd = 'get onLayoutClick(){return e.onLayoutClick}})'
    new_xu_umd = 'get onLayoutClick(){return e.onLayoutClick},get onSettingClick(){return e.onSettingClick}})'
    if old_xu_umd in code and 'get onSettingClick()' not in code:
        code = code.replace(old_xu_umd, new_xu_umd)
        print(f"[{filename}] Patched XU options passthrough with onSettingClick UMD!")

    # 9. Measure Tool High-Contrast Badge Styling (removes blue background with green text)
    old_measure_js = '''      // Info label
      {
        type: "text",
        ignoreEvent: !0,
        attrs: {
          x: d + 8,
          y: m - 8,
          text: `${b}${s.toFixed(2)} (${b}${a.toFixed(2)}%)`
        },
        styles: { color: g, size: 12 }
      },
      {
        type: "text",
        ignoreEvent: !0,
        attrs: {
          x: d + 8,
          y: m + 8,
          text: `⏱ ${p}`
        },
        styles: { color: "#999", size: 11 }
      }'''
    new_measure_js = '''      // Info label
      {
        type: "text",
        ignoreEvent: !0,
        attrs: {
          x: d + 8,
          y: m - 8,
          text: `${b}${s.toFixed(2)} (${b}${a.toFixed(2)}%)`
        },
        styles: { color: "#ffffff", size: 12, backgroundColor: f ? "#089981" : "#f23645", borderColor: "transparent", borderRadius: 4, paddingLeft: 6, paddingRight: 6, paddingTop: 3, paddingBottom: 3 }
      },
      {
        type: "text",
        ignoreEvent: !0,
        attrs: {
          x: d + 8,
          y: m + 14,
          text: `⏱ ${p}`
        },
        styles: { color: "#ffffff", size: 11, backgroundColor: "rgba(15, 23, 42, 0.9)", borderColor: "rgba(255, 255, 255, 0.2)", borderRadius: 4, paddingLeft: 6, paddingRight: 6, paddingTop: 2, paddingBottom: 2 }
      }'''
    if old_measure_js in code:
        code = code.replace(old_measure_js, new_measure_js)
        print(f"[{filename}] Patched measure tool text badge JS!")

    old_measure_umd = '{type:"text",ignoreEvent:!0,attrs:{x:d+8,y:m-8,text:`${b}${s.toFixed(2)} (${b}${a.toFixed(2)}%)`},styles:{color:_,size:12}},{type:"text",ignoreEvent:!0,attrs:{x:d+8,y:m+8,text:`⏱ ${p}`},styles:{color:"#999",size:11}}'
    new_measure_umd = '{type:"text",ignoreEvent:!0,attrs:{x:d+8,y:m-8,text:`${b}${s.toFixed(2)} (${b}${a.toFixed(2)}%)`},styles:{color:"#ffffff",size:12,backgroundColor:f?"#089981":"#f23645",borderColor:"transparent",borderRadius:4,paddingLeft:6,paddingRight:6,paddingTop:3,paddingBottom:3}},{type:"text",ignoreEvent:!0,attrs:{x:d+8,y:m+14,text:`⏱ ${p}`},styles:{color:"#ffffff",size:11,backgroundColor:"rgba(15, 23, 42, 0.9)",borderColor:"rgba(255, 255, 255, 0.2)",borderRadius:4,paddingLeft:6,paddingRight:6,paddingTop:2,paddingBottom:2}}'
    if old_measure_umd in code:
        code = code.replace(old_measure_umd, new_measure_umd)
        print(f"[{filename}] Patched measure tool text badge UMD!")

    with open(filename, 'w', encoding='utf-8') as f:
        f.write(code)

    # Re-read for idempotent Phase 2 additions (data-tool-key + createDrawing/syncDrawings API)
    with open(filename, 'r', encoding='utf-8') as f:
        code = f.read()

    # 11. Add data-tool-key to DrawingBar list items for reliable Favorites menu detection
    old_li_js = '''            return pe.list.map((qt) => (() => {
              const F = vo.cloneNode(!0), be = F.firstChild;
              return F.$$click = () => {'''
    new_li_js = '''            return pe.list.map((qt) => (() => {
              const F = vo.cloneNode(!0), be = F.firstChild;
              return F.setAttribute("data-tool-key", qt.key), F.$$click = () => {'''
    if old_li_js in code:
        code = code.replace(old_li_js, new_li_js)
        print(f"[{filename}] Patched DrawingBar data-tool-key JS!")

    old_li_umd = 'return pe.list.map(qt=>((()=>{const F=vo.cloneNode(!0),be=F.firstChild;return F.$$click=()=>{'
    if old_li_umd in code:
        code = code.replace(old_li_umd, 'return pe.list.map(qt=>((()=>{const F=vo.cloneNode(!0),be=F.firstChild;return F.setAttribute("data-tool-key",qt.key),F.$$click=()=>{')
        print(f"[{filename}] Patched DrawingBar data-tool-key UMD!")

    old_li_umd2 = '),we=F.firstChild;return F.$$click=()=>{de.setter(tn.key),'
    new_li_umd2 = '),we=F.firstChild;return F.setAttribute("data-tool-key",tn.key),F.$$click=()=>{de.setter(tn.key),'
    if old_li_umd2 in code:
        code = code.replace(old_li_umd2, new_li_umd2)
        print(f"[{filename}] Patched DrawingBar data-tool-key UMD2!")

    # 12. Expose createDrawing and syncDrawings on internal ref & KLineChartPro wrapper
    old_ref_js = '''    getDrawings: (E) => r.getDrawings(E) ?? [],
    setDrawings: (E, N) => {
      r.setDrawings(E, N), E === d().ticker && (n == null || n.removeOverlay(), N.forEach((Q) => tr(Q)));
    },
    getWidget: () => n'''
    new_ref_js = '''    getDrawings: (E) => r.getDrawings(E) ?? [],
    setDrawings: (E, N) => {
      r.setDrawings(E, N), E === d().ticker && (n == null || n.removeOverlay(), N.forEach((Q) => tr(Q)));
    },
    createDrawing: (E) => (tr(E), kn()),
    syncDrawings: () => kn(),
    getWidget: () => n'''
    if old_ref_js in code:
        code = code.replace(old_ref_js, new_ref_js)
        print(f"[{filename}] Patched createDrawing & syncDrawings ref JS!")

    old_ref_umd = 'getDrawings:k=>r.getDrawings(k)??[],setDrawings:(k,N)=>{r.setDrawings(k,N),k===d().ticker&&(n==null||n.removeOverlay(),N.forEach(X=>Xr(X)))},getWidget:()=>n'
    new_ref_umd = 'getDrawings:k=>r.getDrawings(k)??[],setDrawings:(k,N)=>{r.setDrawings(k,N),k===d().ticker&&(n==null||n.removeOverlay(),N.forEach(X=>Xr(X)))},createDrawing:k=>(Xr(k),Vn()),syncDrawings:()=>Vn(),getWidget:()=>n'
    if old_ref_umd in code:
        code = code.replace(old_ref_umd, new_ref_umd)
        print(f"[{filename}] Patched createDrawing & syncDrawings ref UMD!")

    old_cls_js = '''  setDrawings(e, n) {
    var i, r;
    (r = (i = this._chartApi) == null ? void 0 : i.setDrawings) == null || r.call(i, e, n);
  }
  getWidget() {'''
    new_cls_js = '''  setDrawings(e, n) {
    var i, r;
    (r = (i = this._chartApi) == null ? void 0 : i.setDrawings) == null || r.call(i, e, n);
  }
  createDrawing(e) {
    var n, i;
    return (i = (n = this._chartApi) == null ? void 0 : n.createDrawing) == null ? void 0 : i.call(n, e);
  }
  syncDrawings() {
    var e, n;
    (n = (e = this._chartApi) == null ? void 0 : e.syncDrawings) == null || n.call(e);
  }
  getWidget() {'''
    if old_cls_js in code:
        code = code.replace(old_cls_js, new_cls_js)
        print(f"[{filename}] Patched KLineChartPro.createDrawing & syncDrawings JS!")

    old_cls_umd = 'setDrawings(e,n){var i,r;(r=(i=this._chartApi)==null?void 0:i.setDrawings)==null||r.call(i,e,n)}getWidget(){'
    new_cls_umd = 'setDrawings(e,n){var i,r;(r=(i=this._chartApi)==null?void 0:i.setDrawings)==null||r.call(i,e,n)}createDrawing(e){var n,i;return(i=(n=this._chartApi)==null?void 0:n.createDrawing)==null?void 0:i.call(n,e)}syncDrawings(){var e,n;(n=(e=this._chartApi)==null?void 0:e.syncDrawings)==null||n.call(e)}getWidget(){'
    if old_cls_umd in code:
        code = code.replace(old_cls_umd, new_cls_umd)
        print(f"[{filename}] Patched KLineChartPro.createDrawing & syncDrawings UMD!")

    with open(filename, 'w', encoding='utf-8') as f:
        f.write(code)

# 10. Type definitions patch for ChartProOptions.onSettingClick and ChartPro.createDrawing / syncDrawings
dts_path = 'node_modules/@simahfud/klinecharts-pro/dist/index.d.ts'
if os.path.exists(dts_path):
    with open(dts_path, 'r', encoding='utf-8') as f:
        dts = f.read()
    if 'onSettingClick?: () => void;' not in dts and 'onLayoutClick?: () => void;' in dts:
        dts = dts.replace('onLayoutClick?: () => void;', 'onLayoutClick?: () => void;\n\tonSettingClick?: () => void;')
        print(f"[{dts_path}] Patched ChartProOptions with onSettingClick!")
    if 'createDrawing?(' not in dts and 'getWidget?(): any;' in dts:
        dts = dts.replace('getWidget?(): any;', 'createDrawing?(overlay: any): any;\n\tsyncDrawings?(): void;\n\tgetWidget?(): any;')
        print(f"[{dts_path}] Patched ChartPro interface with createDrawing & syncDrawings!")
    if 'createDrawing(' not in dts and 'getWidget(): any;' in dts:
        dts = dts.replace('getWidget(): any;', 'createDrawing(overlay: any): any;\n\tsyncDrawings(): void;\n\tgetWidget(): any;')
        print(f"[{dts_path}] Patched KLineChartPro class with createDrawing & syncDrawings!")
    with open(dts_path, 'w', encoding='utf-8') as f:
        f.write(dts)

print("Patch script complete.")
