// Page-specific help complements the first-login workspace introduction.
// Only controls actually present for this role and record state become steps.
const guides = {
  Home: [
    [".member-hero", "Your member account", "Check your name and membership ID here. Keep your sign-in details private."],
    [".workspace-tile", "Your membership card", "Open Membership to show or save your card and check your achievements."],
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
    ["h1", "Your admission passes", "Find your event here after registration or payment approval. A receipt alone cannot admit you."],
    [".ticket-status", "Check the status", "Only use a current ticket for the named event. A used or revoked pass cannot admit you."],
    [".cinema-ticket canvas", "Present your QR", "Show this code to assigned staff. Keep your downloaded copy private."],
    [".cinema-ticket summary", "Manual entry", "If scanning fails, show staff the private ticket code."],
    [".empty", "No ticket yet", "Check Giving for pending proof. Browse events for future opportunities."],
  ],
  Admin: [
    [".overview-metrics", "Review activity", "Check current totals before choosing what needs attention."],
    [".workspace-tile", "People", "Issue accounts and review membership applications here."],
    [".workspace-tile:nth-child(2)", "Events", "Create a draft, check the details and assign staff."],
  ],
  Events: [
    ['form input[name=name]', "Name your event", "Create a draft with a clear name, description and venue."],
    ['form input[name=starts]', "Set a date", "Enter the local date and time in Tanzania."],
    ['form input[name=price]', "Set admission", "Enter whole Tanzanian shillings or zero for a free event. Check capacity before saving."],
    ['form button[type=submit]', "Review your draft", "Saving creates a draft. Check it before publishing to visitors."],
    ['select[name=person]', "Assign a staff member", "Choose an eligible person and confirm the correct event before assigning them."],
  ],
  "Manage gallery": [
    ['input[name=title]', "Start a draft", "Give the album a title that visitors will recognize."],
    ['select[name=event]', "Link an event", "Choose the matching event so its photographs stay together. Save the draft."],
    ['input[type=search]', "Find the album", "Search by title, then open Upload photograph. Use only photographs approved for publication."],
    ['input[name=caption]', "Describe the photograph", "Write a brief, accurate caption without sharing sensitive personal details."],
    ['input[type=file]', "Review before publishing", "Check permission and image quality before uploading. Publish the album when the approved photographs are ready."],
  ],
  "Event staff": [
    ['select[name=event]', "Choose the event", "Check the event name before verifying a ticket."],
    [".scanner-frame", "Capture the QR", "Start the camera or choose a saved QR image. Keep the code inside the frame."],
    ['input[name=token]', "Verify identity", "Check the ticket and match the displayed attendee name. Confirm admission only after a valid result."],
  ],
  Guest: [
    [".guest-hero", "Visit as a guest", "No membership account is needed. Check submission availability before paying."],
    ["#guest-status input", "Find an existing ticket", "Use the private reference saved after submission to retrieve your receipt or ticket."],
    ['#guest-proof select', "Choose the invited event", "Check the event and amount against your transfer before sending proof."],
  ],
  "Payment queue": [
    ["h1", "Review a payment", "Compare the receipt with the actual incoming transfer before approving."],
    [".notice", "Check warnings", "Read the review notes and investigate duplicate references. A screenshot cannot confirm payment."],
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
    let opened;
    function clear() {
      steps[index].target.classList.remove("page-guide-focus");
      if (opened) opened.open = false;
      opened = null;
    }
    function position() {
      const target = steps[index].target;
      const available = innerHeight - dialog.offsetHeight;
      const rect = target.getBoundingClientRect();
      window.scrollBy({top: rect.top - Math.max(76, (available - rect.height) / 2), behavior: "instant"});
      const bounds = target.getBoundingClientRect();
      dialog.classList.toggle("page-guide-top", bounds.bottom > available - 12 && bounds.top > dialog.offsetHeight + 12);
    }
    function show(step) {
      clear();
      index = step;
      const {target, title, copy} = steps[index];
      opened = target.closest("details:not([open])");
      if (opened) opened.open = true;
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
      dialog.remove();
      if (launcher.isConnected) launcher.focus();
    };
    document.body.append(dialog);
    window.addEventListener("resize", position);
    show(0);
  });
  return () => dialog?.close();
}
