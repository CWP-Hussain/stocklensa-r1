/* StockLensa v2.6.1 — hide the brand header on downward scroll, reveal on upward scroll. */
(function(){
  'use strict';
  function initScrollHeader(){
    var header=document.querySelector('.top');
    if(!header||header.dataset.slScrollReveal==='ready')return;
    header.dataset.slScrollReveal='ready';

    var root=document.documentElement;
    var lastY=Math.max(0,window.scrollY||window.pageYOffset||0);
    var downDistance=0;
    var upDistance=0;
    var rafPending=false;
    var downThreshold=12;
    var upThreshold=8;
    var revealZone=88;
    var keyboardMode=false;

    function menuIsOpen(){
      var menu=document.getElementById('headerMenu');
      return !!(menu&&menu.classList.contains('open'));
    }
    function interactionNeedsHeader(){
      var active=document.activeElement;
      var isFormControl=!!(active&&/^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName));
      return menuIsOpen() || (header.contains(active)&&(keyboardMode||isFormControl));
    }
    function showHeader(){
      root.classList.remove('sl-header-hidden');
      header.setAttribute('data-scroll-visibility','shown');
    }
    function hideHeader(){
      root.classList.add('sl-header-hidden');
      header.setAttribute('data-scroll-visibility','hidden');
    }
    function onScrollFrame(){
      var y=Math.max(0,window.scrollY||window.pageYOffset||document.documentElement.scrollTop||0);
      var delta=y-lastY;
      lastY=y;

      if(y<=revealZone){
        downDistance=0;upDistance=0;showHeader();return;
      }
      if(interactionNeedsHeader()){
        downDistance=0;upDistance=0;showHeader();return;
      }
      if(delta>0){
        downDistance+=delta;upDistance=0;
        if(downDistance>=downThreshold)hideHeader();
      }else if(delta<0){
        upDistance+=Math.abs(delta);downDistance=0;
        if(upDistance>=upThreshold)showHeader();
      }
    }
    function onScroll(){
      if(rafPending)return;
      rafPending=true;
      window.requestAnimationFrame(function(){rafPending=false;onScrollFrame();});
    }

    window.addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('resize',function(){
      if((window.scrollY||window.pageYOffset||0)<=revealZone)showHeader();
    },{passive:true});
    header.addEventListener('focusin',showHeader);
    header.addEventListener('pointerdown',showHeader,{passive:true});
    document.addEventListener('keydown',function(e){
      if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown','Enter',' '].indexOf(e.key)!==-1)keyboardMode=true;
      if(e.key==='Escape'&&menuIsOpen())showHeader();
    });
    document.addEventListener('pointerdown',function(){keyboardMode=false;},{capture:true,passive:true});
    document.addEventListener('visibilitychange',function(){
      if(!document.hidden){lastY=Math.max(0,window.scrollY||window.pageYOffset||0);downDistance=0;upDistance=0;}
    });
    showHeader();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initScrollHeader,{once:true});
  else initScrollHeader();
})();
