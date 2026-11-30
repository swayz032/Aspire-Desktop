export const contactsStyles = `
.ec-contacts{
  max-width:1280px;
  margin-inline:auto;
  padding:clamp(16px,2.5vw,32px);
  border:1px solid #45494d;
  border-radius:16px;
  background:linear-gradient(155deg,#141719,#0a0c0e 82%);
}
.ec-contacts-header{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:24px}
.ec-contacts-search{display:flex;align-items:center;gap:9px;padding:8px 12px;border:1px solid #45494d;border-radius:9px;background:#171b1e;color:#8ed3ff;width:min(100%,300px)}
.ec-contacts-search svg{flex:none}
.ec-app .ec-contacts-search input{min-width:0;width:100%;border:0;background:transparent;font-size:14px}
.ec-contacts-search input::placeholder{color:#c2d0d9;opacity:1}
.ec-contacts-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:14px}
.ec-app .ec-contact-card{
  display:flex;
  flex-direction:column;
  align-items:flex-start;
  position:relative;
  gap:5px;
  text-align:left;
  padding:20px;
  min-width:0;
  border:1px solid #3d4246;
  border-radius:12px;
  background:linear-gradient(145deg,#1a1e22,#111315 82%);
}
.ec-app .ec-contact-card:hover{border-color:#9d8050;background:#1a1d20}
.ec-contact-avatar{
  display:grid;
  place-items:center;
  flex:none;
  width:58px;
  height:58px;
  border:1px solid color-mix(in srgb,var(--contact-color) 58%,#171b1e);
  border-radius:17px;
  color:var(--contact-color);
  background:linear-gradient(145deg,color-mix(in srgb,var(--contact-color) 24%,#15181b),#171a1c);
  box-shadow:inset 0 1px 0 #ffffff20,0 6px 14px #0005;
  font-size:21px;
  font-weight:650;
}
.ec-contact-card .ec-contact-avatar{margin-bottom:9px}
.ec-contact-arrow{position:absolute;inset:20px 20px auto auto;color:#f2ce91}
.ec-contact-card>strong{font-size:18px;line-height:1.35;color:#fff;overflow-wrap:anywhere}
.ec-contact-company{font-size:14px;color:#e2eef6}
.ec-contact-email,.ec-contact-identity p{display:flex;align-items:center;gap:8px;color:#d8ecfb;overflow-wrap:anywhere;min-width:0}
.ec-contact-email{margin-top:6px;font-size:13px;max-width:100%}
.ec-contact-email svg,.ec-contact-identity svg{flex:none;color:#8ed3ff}
.ec-contacts-source{display:flex;gap:7px;align-items:center;margin-top:18px!important;color:#c7d5df;font-size:13px}
.ec-contact-back{margin-bottom:18px}
.ec-contact-profile{display:flex;align-items:center;gap:20px;flex-wrap:wrap;padding-bottom:20px;border-bottom:1px solid #45494d}
.ec-contact-profile>.ec-contact-avatar{width:76px;height:76px;border-radius:22px;font-size:27px}
.ec-contact-identity{flex:1;min-width:min(100%,210px)}
.ec-contact-identity h1{font-size:clamp(28px,4vw,42px);letter-spacing:-.7px;color:#fff;overflow-wrap:anywhere}
.ec-contact-identity p{font-size:14px;margin-top:5px}
.ec-contact-history{margin-top:18px}
@media(min-width:1101px) and (max-width:1240px){
  .ec-workspace-controls{grid-template-columns:minmax(0,1fr);gap:8px}
  .ec-workspace-controls>.ec-mode-dock{grid-column:1;grid-row:2;justify-self:center;max-width:100%}
  .ec-workspace-controls>.ec-mailbox-controls{grid-column:1;grid-row:1}
}
@media(max-width:760px){
  .ec-contact-profile{gap:12px}
  .ec-contact-profile>.ec-contact-avatar{width:54px;height:54px;border-radius:15px;font-size:20px}
  .ec-contact-identity{min-width:145px}
  .ec-app .ec-mode-dock{gap:0}
  .ec-app .ec-mode-dock>button{min-width:0;padding-inline:3px}
}
@media(max-width:360px){.ec-app .ec-mode-dock{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}}
`;
