function c(n){return n?n.endsWith("s")?n:`${n}s`:""}function o(n,e){const r=(e??"").replace(/\.(md|json)$/,"").replace(/^\/+|\/+$/g,"");return`/component/${c(n)}/${r}`}export{o as c,c as p};
