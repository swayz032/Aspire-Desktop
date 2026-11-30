export const officeMessagesStyles = `
.om-panel{max-width:1280px;margin-inline:auto;padding:clamp(16px,2.6vw,32px);border:1px solid #45494d;border-radius:16px;background:linear-gradient(155deg,#15181a,#0d1012 85%)}
.om-detail-heading{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:20px}
.om-app .om-panel h1{font-size:clamp(26px,4vw,38px);letter-spacing:-.8px;font-weight:600;line-height:1.15;overflow-wrap:anywhere}
.om-count,.om-type{font-size:14px;color:#bce2fa}
.om-preview-note{max-width:1280px;margin:12px auto 0!important;font-size:12px;color:#c3cdd6}
.om-rows{border-top:1px solid #45494d}
.om-app .om-row{display:grid;width:100%;grid-template-columns:46px minmax(0,1fr) auto 16px;gap:16px;align-items:start;text-align:left;padding:17px 4px;border-bottom:1px solid #45494d;border-radius:0;background:transparent}
.om-app .om-row:hover{background:#ffffff08}
.om-avatar,.om-date{display:grid;place-items:center;flex:none;width:46px;height:46px;border-radius:12px;border:1px solid color-mix(in srgb,var(--person-color,#ffdb91) 58%,#1a1f22);background:linear-gradient(145deg,color-mix(in srgb,var(--person-color,#ffdb91) 22%,#15181b),#15181b);color:var(--person-color,#ffdb91);font-size:15px;font-weight:650;overflow:hidden}
.om-avatar img{display:block;width:100%;height:100%;object-fit:cover;object-position:center 35%}
.om-date{line-height:1;align-content:center;gap:2px}.om-date b{font-size:20px}.om-date small{font-size:11px}
.om-row-text{display:grid;gap:4px;min-width:0}
.om-row-text>strong{font-size:19px;line-height:1.3;color:#fff;overflow-wrap:anywhere}
.om-row-from{display:flex;align-items:center;gap:3px 10px;flex-wrap:wrap;color:#e0f0fc;font-size:14px;font-weight:650}
.om-row-from>span{color:#c9d9e5;font-weight:500}
.om-row-from small{font-size:12px;font-weight:500;color:#c6d6e1;white-space:nowrap}
.om-row-from i{flex:none;width:6px;height:6px;background:#ffda86;border-radius:50%}
.om-row-description{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;max-width:80ch;color:#edf4fa;font-size:15px;font-weight:450;line-height:1.55}
.om-row-fact{display:flex;align-items:baseline;gap:7px;color:#c4e8ff;font-size:14px;font-weight:600;line-height:1.45}
.om-row-fact svg{flex:none;align-self:center}
.om-row-due{color:#ffe1a0}
.om-row-meta{justify-self:end}
.om-status{display:inline-flex;align-items:center;min-height:28px;padding:4px 8px;border:1px solid #495059;border-radius:6px;background:#1b2329;color:#e5f1fa;font-size:12px;font-weight:600;white-space:nowrap}
.om-status[data-action=true]{border-color:#8a6b39;background:#392d1a;color:#ffe1a0}
.om-row-open{color:#ffda86;margin-top:6px}
.om-person{display:flex;align-items:center;gap:11px;min-width:0}.om-person strong,.om-person small{display:block;overflow-wrap:anywhere}.om-person small{font-size:13px;color:#cbdfed}
.om-back{margin-bottom:12px}.om-detail-heading{margin-bottom:14px}.om-detail-heading h1{margin-top:5px}.om-message-body{max-width:780px;margin:16px 0!important;color:#edf5fb;font-size:16px;line-height:1.65;overflow-wrap:anywhere}
.om-meeting-detail{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:16px;margin-bottom:20px;border:1px solid #5e533d;border-radius:10px;background:#211c15;color:#ffe1a0}
.om-meeting-detail>div:first-of-type{flex:1}.om-meeting-detail strong,.om-meeting-detail span{display:block}.om-meeting-detail span{color:#eef4f8;font-size:14px}.om-rsvp{display:flex;flex-wrap:wrap;gap:7px}
.om-app .om-rsvp button[aria-pressed=true]{background:#4a3820!important;border-color:#ad8951!important;color:#ffe1a0!important}
.om-request-detail{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:20px;padding-top:16px;border-top:1px solid #45494d}
.om-request-detail h2{font-size:23px;margin-bottom:6px}.om-request-detail p{color:#e6eff6;font-size:14px}
.om-options{border:0;padding:0;margin:12px 0}.om-options legend{font-size:13px;color:#c8dbe9;margin-bottom:6px}.om-options label{display:flex;align-items:center;gap:11px;border:1px solid #45494d;border-radius:9px;padding:10px;margin-bottom:6px;cursor:pointer;background:#171b1e}.om-options label:has(input:checked){border-color:#ad8951;background:#2b2319}.om-options input{accent-color:#ffda86}.om-options strong,.om-options small{display:block}.om-options small{font-size:13px;color:#d5e6f1}
.om-site-plan{align-self:start;display:grid;gap:10px;padding:20px;border-radius:12px;border:1px solid #546576;background:repeating-linear-gradient(0deg,#8ccfff0b 0 1px,transparent 1px 20px),repeating-linear-gradient(90deg,#8ccfff0b 0 1px,transparent 1px 20px),#151e26;color:#dceeff}
.om-site-plan>span{font-size:13px;color:#a8dcff}.om-site-plan>strong{font-size:22px}.om-site-plan>div{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid #4e6172;padding-block:8px;font-size:14px}.om-site-plan>div>b{color:#ffe1a0}.om-site-plan>small{font-size:12px}
.om-request-detail .om-confirmed{display:flex;align-items:center;gap:8px;color:#aef0c9;font-weight:650}
.om-compose .ec-compose-field>label,.om-compose-label{flex:0 0 72px}
.om-compose-label{font-size:15px;color:#d6edfc;font-weight:550}
.om-compose-message{display:flex;flex:1;flex-direction:column}
.om-address-mode{padding-block:8px}.om-address-mode .ec-segmented{flex-wrap:wrap;min-width:0}
.om-field{display:grid;gap:7px;font-size:14px;color:#e5f0f8;min-width:0}
.om-app .om-field input{width:100%;min-width:0;padding:10px 12px;background:#171c20;border:1px solid #56616a;border-radius:7px;color:#fff}
.om-lookup{display:grid;grid-template-columns:1fr 1fr auto;align-items:end;gap:10px;padding:12px 0;border-bottom:1px solid #45494d}.om-error{margin-top:9px!important;color:#ffca9e;font-size:14px}.om-recipient{border:1px solid #546576;background:#161e24;border-radius:10px;padding:10px;margin-top:14px}.om-recipient>svg{margin-left:auto;color:#b3e5c9}
.om-empty{color:#d2e3ef;padding:20px 0;font-size:15px}
.om-detail-files{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 20px}
.om-detail-files .ec-button{max-width:100%;white-space:normal;text-align:left}
.om-detail-files .ec-button>span{overflow-wrap:anywhere}
.om-detail-files svg{flex:none}
.om-dialog-body{padding:18px;display:grid;gap:14px;color:#fff;overflow-wrap:anywhere}.om-dialog-body h3,.om-dialog-body p{margin:0}.om-dialog-body>button{justify-self:start}
@media(max-width:760px){
  .om-app .om-row{grid-template-columns:38px minmax(0,1fr);gap:6px 11px;padding-block:12px}.om-row-meta{grid-column:2;display:flex;align-items:center;flex-wrap:wrap}.om-row-open{display:none}.om-row .om-avatar,.om-row .om-date{width:38px;height:38px}.om-request-detail{grid-template-columns:1fr}.om-lookup{grid-template-columns:1fr 1fr}.om-lookup button{grid-column:1/-1;justify-self:start}.om-panel{padding:14px}
  .om-row-meta{justify-self:start}.om-row-description{-webkit-line-clamp:3}.om-row-text>strong{font-size:17px}
  .om-compose .ec-compose-field>label,.om-compose-label{flex-basis:65px;font-size:13px}
  .om-address-mode .ec-segmented>button{padding:8px;font-size:12px}
}
@media(max-width:360px){
  .om-address-mode{display:grid;justify-items:start}
  .om-address-mode .ec-segmented>button{white-space:normal}
}
`;
