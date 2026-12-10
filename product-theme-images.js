// Product artwork follows the app's saved theme, including changes without reload.
const root=document.documentElement;
const apply=img=>{
 const source=root.dataset.buyerTheme==='dark'?img.dataset.productDark:img.dataset.productLight;
 if(img.getAttribute('src')!==source)img.src=source;
};
export function setThemedProductImage(img,dark,light){
 img.dataset.productDark=dark;img.dataset.productLight=light;apply(img);
}
new MutationObserver(()=>{
 for(const img of document.querySelectorAll('img[data-product-light]'))apply(img);
}).observe(root,{attributes:true,attributeFilter:['data-buyer-theme']});
