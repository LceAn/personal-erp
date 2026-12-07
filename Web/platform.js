// Browser capabilities live behind an explicit adapter. Future clients can
// supply the same contract without exposing a native bridge to domain models.
export function createWebPlatform({window:win,document:doc,navigator:nav=win?.navigator}={}) {
  const capabilities=()=>({
    kind:'web',
    secure:win?.isSecureContext===true,
    standalone:Boolean(win?.matchMedia?.('(display-mode: standalone)').matches||nav?.standalone===true),
    clipboard:win?.isSecureContext===true&&typeof nav?.clipboard?.writeText==='function',
    download:typeof win?.URL?.createObjectURL==='function'&&Boolean(doc),
    offlineShell:win?.isSecureContext===true&&Boolean(nav&&'serviceWorker' in nav),
    ios:Boolean(/iPad|iPhone|iPod/.test(nav?.userAgent||'')||nav?.platform==='MacIntel'&&nav?.maxTouchPoints>1),
  });
  return Object.freeze({
    capabilities,
    async copyText(value){
      if(!capabilities().clipboard)throw new Error('当前访问环境不支持自动复制，请手动选择复制');
      await nav.clipboard.writeText(String(value));
    },
    downloadFile({content,name,type='application/octet-stream'}){
      if(!capabilities().download)throw new Error('当前环境不支持文件导出，请使用浏览器打开后重试');
      const blob=new win.Blob([content],{type}),url=win.URL.createObjectURL(blob),link=doc.createElement('a');
      link.href=url;link.download=name;link.hidden=true;doc.body.append(link);
      try{link.click();}finally{link.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);}
    },
  });
}

export function installationState(capabilities,{promptAvailable=false}={}){
  if(capabilities.standalone)return {status:'应用窗口',title:'已在独立窗口中运行',hint:'通过桌面或主屏幕快捷入口打开，数据仍与当前服务保持连接。',canInstall:false,iosSteps:false};
  if(!capabilities.secure)return {status:'浏览器访问',title:'当前通过浏览器访问',hint:'当前地址使用普通 HTTP。配置 HTTPS 后，可在支持的浏览器中安装到桌面或主屏幕。',canInstall:false,iosSteps:false};
  if(capabilities.ios)return {status:'添加到主屏幕',title:'在 Safari 中添加',hint:'打开 Safari 的分享菜单，选择“添加到主屏幕”，以后可从主屏幕进入。',canInstall:false,iosSteps:true};
  if(promptAvailable)return {status:'可以安装',title:'安装到此设备',hint:'安装后可在独立窗口中打开。离线时仍需留意待同步记录。',canInstall:true,iosSteps:false};
  return {status:'浏览器访问',title:'检查浏览器安装入口',hint:'若浏览器提供安装功能，可在地址栏或菜单中添加此应用；当前没有可直接调用的安装入口。',canInstall:false,iosSteps:false};
}
