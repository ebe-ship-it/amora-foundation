// Page-specific help complements the first-login workspace introduction.
// Only controls actually present for this role and record state become steps.
const guides = {
  Home: [
    [".member-hero", "Your member account", "Check your name and membership ID here. Keep your sign-in details private."],
    ['[data-guide-destination="Membership"]', "Your membership card", "Open Membership to show or save your card and check your achievements."],
    [".workspace-grid", "Quick actions", "Go straight to your tickets or assigned tasks. Open Giving from the menu to submit proof or find receipts."],
  ],
  Membership: [
    [".native-card-brand", "Your member card", "Use Flip card to see your membership details and verification code."],
    ["progress", "Giving progress", "Only verified contributions count toward this goal."],
  ],
  Giving: [
    ['[aria-label="Payment purpose"]', "Choose a purpose", "Choose general giving, a campaign or an event before sending money."],
    [".instruction-number", "Check the recipient", "Copy the number, then confirm the recipient in M-Pesa. Make the transfer on your phone."],
    [".payment-instruction-stub", "Submission availability", "Follow the current instructions. If submissions are closed, wait before making a transfer."],
    ["#member-proof input[type=file]", "Upload proof", "Choose a screenshot or PDF. Check any suggested details and submit once."],
    [".pending-summary", "Track your payment", "Pending proof stays separate from your total until Treasury verifies the transfer."],
  ],
  Tickets: [
    ["h2", "Your admission passes", "Find your event here after registration or payment approval. A receipt alone cannot admit you."],
    [".ticket-status", "Check the status", "Only use a current ticket for the named event. A used or revoked pass cannot admit you."],
    [".cinema-ticket canvas", "Present your QR", "Show this code to assigned staff. Keep your downloaded copy private."],
    [".cinema-ticket summary", "Manual entry", "If scanning fails, show staff the private ticket code."],
    [".empty", "No ticket yet", "Check Giving for pending proof. Browse events for future opportunities."],
  ],
  Admin: [
    [".admin-attention", "See what needs attention", "Open a queue to review pending applications, support requests or expenses."],
    ['[data-guide-destination="People"]', "People", "Issue accounts and review membership applications here."],
    ['[data-guide-destination="Events"]', "Events", "Create a draft, check the details and assign staff."],
  ],
  People: [
    ["h1", "Manage people", "Review membership applications and existing accounts. Only issue credentials to approved members."],
    ['[data-guide="issue-account"] input[name=name]', "Issue a member account", "Enter the member’s full name. Share the generated ID and temporary password privately."],
    ['[data-guide="issue-account"] .role-choices', "Assign only the duties they need", "Membership is included. Add staff or treasury access only when the person is responsible for that work."],
  ],
  Settings: [
    ["h1", "Manage settings", "Only authorized owners can change where payments go or open intake."],
    ['[data-guide="official-destination"]', "Confirm the payment recipient", "Verify the official number and recipient before changing it. You will confirm the change with your current AMORA password."],
    ['[data-guide="member-intake"]', "Member submissions", "This switch controls whether signed-in members can submit payment proof. It does not open guest intake."],
    ['[data-guide="guest-intake"]', "Applications and free-event registration", "This separate switch does not open public guest payments or restart guest chat."],
  ],
  Treasurer: [
    ["h1", "Treasury overview", "Start with the outstanding payment queue, then check the ledger and reports."],
    ['[data-guide-destination="Payment queue"]', "Review proof", "Compare the evidence to the actual incoming transfer. Ask for clarification when the details do not match."],
    ['[data-guide-destination="Finance reports"]', "Download reports", "Use authorized PDF reports to reconcile recorded transactions."],
  ],
  "IT workspace": [
    ["h1", "Technology workspace", "This workspace shows your assigned technology duties, not private treasury or administrative records."],
    ['[data-guide-destination="Tasks"]', "See assigned work", "Open your work list to see what needs your attention."],
    ['[data-guide-destination="Updates"]', "Find your support requests", "Read your own messages and existing support requests here."],
  ],
  Account: [
    ['input[name=current][autocomplete="current-password"]', "Use your current password", "If this is your first sign-in, enter the temporary password privately and choose a replacement."],
    ['input[name=password][autocomplete="new-password"]', "Choose a new password", "Use 12 or more characters. You will sign in again after saving the change."],
  ],
  Events: [
    ['form[data-guide="admin-create-event"] input[name=name]', "Name your event", "Create a draft with a clear name, description and venue."],
    ['form[data-guide="admin-create-event"] input[name=starts]', "Set a date", "Enter the local date and time in Tanzania."],
    ['form[data-guide="admin-create-event"] input[name=price]', "Set admission", "Enter whole Tanzanian shillings or zero for a free event. Check capacity before saving."],
    ['form[data-guide="admin-create-event"] button[type=submit]', "Review your draft", "Saving creates a draft. Check it before publishing to visitors."],
    ['select[name=person]', "Assign a staff member", "Choose an eligible person and confirm the correct event before assigning them."],
  ],
  "Manage gallery": [
    ['input[name=title]', "Start a draft", "Give the album a title that visitors will recognize."],
    ['select[name=event]', "Link an event", "Choose the matching event so its photographs stay together. Save the draft."],
    ['input[type=search]', "Find the album", "Search by title, then open Upload photograph. Use only photographs approved for publication."],
    ['input[name=caption]', "Describe the photograph", "Write a brief, accurate caption without sharing sensitive personal details."],
    ['input[type=file]', "Review before publishing", "Images upload as drafts. Preview each one, then explicitly approve photos you have consent to publish."],
  ],
  "Event staff": [
    ['select[name=event]', "Choose the event", "Check the event name before verifying a ticket."],
    [".scanner-frame", "Capture the QR", "Start the camera or choose a saved QR image. Keep the code inside the frame."],
    ['input[name=token]', "Verify identity", "Check the ticket and match the displayed attendee name. Confirm admission only after a valid result."],
  ],
  Guest: [
    [".guest-hero", "You are welcome here", "You do not need an account to ask the AMORA team for help."],
    ['#guest-contact', "Find official contact details", "Use AMORA’s published phone or WhatsApp links when available. Don’t share sign-in details or send money to unverified numbers."],
    ['#guest-status input[name="code"]', "Find an existing ticket", "Use this only if you already have an AMORA ticket code."],
  ],
  "Guest inbox": [
    ["h1", "Private guest inbox", "Only authorized administrators can view these earlier messages. New replies are disabled."],
    ["select", "Filter archived messages", "Choose who sent the last message or show all archived conversations. Replies are closed."],
  ],
  "Payment queue": [
    ["h1", "Review a payment", "Compare the receipt with the actual incoming transfer before approving."],
    [".notice, .empty", "Check warnings", "Read the review notes and investigate duplicate references. A screenshot cannot confirm payment."],
    ['input[name=reference]', "Check the reference", "Use the provider’s confirmed reference and amount. Ask for clarification if the details differ."],
  ],
};

export function mountPageGuide(root, page, personId) {
  if (!Object.hasOwn(guides, page)) return;
  const steps = guides[page].map(([selector, title, copy]) => ({
    target: root.querySelector(selector), title, copy,
  })).filter(step => step.target && !step.target.closest("[hidden]"));
  if (steps.length < 2) return;

  const launcher = document.createElement("button");
  launcher.type = "button";
  launcher.className = "section-link page-guide-launch";
  const key = "amora.page-guide.v1:" + (personId || "guest") + ":" + page;
  launcher.textContent = "Show me around";
  try {
    if (localStorage.getItem(key)) launcher.textContent = "Replay page tour";
  } catch { /* Private browsing may disable storage. */ }
  const heading = root.querySelector(".workspace-heading, .member-hero, .guest-hero, h1");
  if (!heading) return;
  heading.after(launcher);

  let dialog;
  launcher.addEventListener("click", () => {
    dialog = document.createElement("dialog");
    dialog.className = "page-guide";
    const spotlight=document.createElement("div");
    spotlight.className="page-guide-spotlight";spotlight.setAttribute("aria-hidden","true");spotlight.hidden=true;
    dialog.setAttribute("aria-label", "Page tour");
    dialog.innerHTML = `
      <div aria-live="polite" aria-atomic="true">
        <strong></strong><p></p>
      </div>
      <progress aria-label="Tour progress"></progress>
      <div class="page-guide-controls">
        <button type="button">Back</button>
        <button type="button">Skip</button>
        <button type="button">Next</button>
      </div>`;
    const progress = dialog.querySelector("progress");
    progress.max = steps.length;
    const [back, skip, next] = dialog.querySelectorAll("button");
    let index = 0;
    let opened = [];
    function clear() {
      steps[index].target.classList.remove("page-guide-focus");
      for (const disclosure of opened) disclosure.open = false;
      opened = [];
    }
    function paintSpotlight() {
      const target=steps[index].target,r=target.getBoundingClientRect();
      const left=Math.max(0,r.left-6),top=Math.max(0,r.top-6),right=Math.min(innerWidth,r.right+6),bottom=Math.min(innerHeight,r.bottom+6);
      spotlight.hidden=!target.isConnected||right<=left||bottom<=top;
      if(!spotlight.hidden)Object.assign(spotlight.style,{left:left+"px",top:top+"px",width:(right-left)+"px",height:(bottom-top)+"px"});
    }
    function position() {
      const target = steps[index].target;
      const available = innerHeight - dialog.offsetHeight;
      const rect = target.getBoundingClientRect();
      window.scrollBy({top: rect.top - Math.max(76, (available - rect.height) / 2), behavior: "instant"});
      const bounds = target.getBoundingClientRect();
      dialog.classList.toggle("page-guide-top", bounds.bottom > available - 12 && bounds.top > dialog.offsetHeight + 12);
      paintSpotlight();
    }
    function show(step) {
      clear();
      index = step;
      const {target, title, copy} = steps[index];
      for (let node = target.parentElement; node && node !== root; node = node.parentElement) {
        if (node.matches("details:not([open])")) { opened.push(node); node.open = true; }
      }
      target.classList.add("page-guide-focus");
      dialog.querySelector("strong").textContent = (index + 1) + " of " + steps.length + " · " + title;
      dialog.querySelector("p").textContent = copy;
      progress.value = index + 1;
      back.disabled = !index;
      next.textContent = index === steps.length - 1 ? "Finish" : "Next";
      if (!dialog.open) dialog.showModal();
      next.focus({preventScroll: true});
      position();
    }
    function finish() {
      launcher.textContent = "Replay page tour";
      try { localStorage.setItem(key, "done"); } catch { /* Optional preference. */ }
      dialog.close();
    }
    skip.onclick = finish;
    back.onclick = () => show(index - 1);
    next.onclick = () => index === steps.length - 1 ? finish() : show(index + 1);
    dialog.onkeydown = event => {
      if (event.key === "ArrowLeft" && index) show(index - 1);
      if (event.key === "ArrowRight" && index < steps.length - 1) show(index + 1);
    };
    dialog.onclose = () => {
      clear();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", paintSpotlight, true);
      spotlight.remove();dialog.remove();
      if (launcher.isConnected) launcher.focus();
    };
    document.body.append(spotlight,dialog);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", paintSpotlight, true);
    show(0);
  });
  return () => dialog?.close();
}
