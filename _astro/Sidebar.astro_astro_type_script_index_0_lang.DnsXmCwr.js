function i(){const t=window.location.pathname.replace(/^\/code-to-motion/,"").replace(/^\//,"").split("/")[0]||"skills";document.querySelectorAll(".sidebar-nav-link").forEach(e=>{const r=e.dataset.navType,o=e.querySelector(".sidebar-nav-icon")?.querySelector("span");r===t?(e.classList.remove("text-[var(--color-text-primary)]","hover:text-[var(--color-text-primary)]","hover:bg-[var(--color-surface-2)]","hover:shadow-sm"),e.classList.add("bg-[var(--color-surface-3)]","text-[var(--color-text-primary)]","font-medium","shadow-sm"),o?.classList.remove("text-[var(--color-text-secondary)]","group-hover:text-[var(--color-text-primary)]","group-hover:scale-105"),o?.classList.add("text-[var(--color-accent)]","scale-110")):(e.classList.remove("bg-[var(--color-surface-3)]","text-[var(--color-text-primary)]","font-medium","shadow-sm"),e.classList.add("text-[var(--color-text-primary)]","hover:text-[var(--color-text-primary)]","hover:bg-[var(--color-surface-2)]","hover:shadow-sm"),o?.classList.remove("text-[var(--color-accent)]","scale-110"),o?.classList.add("text-[var(--color-text-secondary)]","group-hover:text-[var(--color-text-primary)]","group-hover:scale-105"))})}const u=history.pushState.bind(history);history.pushState=function(...t){u(...t),i()};window.addEventListener("popstate",i);function l(t){const{plugins:e,...r}=t;c(r)}function c(t){document.querySelectorAll(".sidebar-nav-count").forEach(e=>{const r=e.dataset.countType;r&&t[r]&&(e.textContent=String(t[r]))})}fetch("/code-to-motion/counts.json").then(t=>t.json()).then(t=>{l(t)}).catch(()=>{});fetch("/code-to-motion/plugins.json").then(t=>t.json()).then(t=>{c({plugins:t.length})}).catch(()=>{});fetch("/code-to-motion/companies.json").then(t=>t.json()).then(t=>{Array.isArray(t?.companies)&&c({companies:t.companies.length})}).catch(()=>{});window.addEventListener("component-counts",(t=>{l(t.detail)}));let a=null,s=null;function h(){return a||(a=document.createElement("div"),a.className="sidebar-tooltip",a.style.cssText=`
      position: fixed;
      background: var(--color-surface-3);
      color: var(--color-text-primary);
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 500;
      pointer-events: none;
      z-index: 9999;
      opacity: 0;
      transition: opacity 0.15s ease;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      border: 1px solid var(--color-border);
    `,document.body.appendChild(a),a)}function m(t,e){if(!(document.getElementById("sidebar")?.dataset.collapsed==="true"))return;s&&(clearTimeout(s),s=null);const o=h();o.textContent=e;const n=t.getBoundingClientRect();o.style.left=`${n.right+12}px`,o.style.top=`${n.top+n.height/2}px`,o.style.transform="translateY(-50%)",o.offsetHeight,o.style.opacity="1"}function v(){a&&(s=window.setTimeout(()=>{a&&(a.style.opacity="0")},100))}function p(){document.querySelectorAll("[data-tooltip]").forEach(t=>{const e=t,r=e.dataset.tooltip||"";e.dataset.tooltipBound!=="true"&&(e.addEventListener("mouseenter",()=>m(e,r)),e.addEventListener("mouseleave",v),e.dataset.tooltipBound="true")})}p();document.addEventListener("astro:page-load",p);
