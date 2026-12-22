"""Run locally on Windows. Never passes keys in arguments or to a browser."""

import tkinter as tk
from tkinter import ttk
from concurrent.futures import ThreadPoolExecutor
import webbrowser
import gemini
import sys
import photos
import mailer
from dotenv import load_dotenv

load_dotenv(gemini.STORE.with_name(".env"))


def main():
    mail_mode = "--resend" in sys.argv
    photo_mode = "--photos" in sys.argv
    root = tk.Tk()
    root.title(
        "Beyond Miles  •  Resend setup"
        if mail_mode
        else "Beyond Miles  •  Unsplash setup"
        if photo_mode
        else "Beyond Miles  •  Gemini setup"
    )
    root.configure(bg="#f2f7f7")
    root.resizable(False, False)
    box = tk.Frame(root, padx=28, pady=24, bg="#f2f7f7")
    box.pack()

    def label(text, size=11, bold=False):
        w = tk.Label(
            box,
            text=text,
            wraplength=490,
            justify="left",
            font=("Segoe UI", size, "bold" if bold else "normal"),
            fg="#11354b",
            bg="#f2f7f7",
        )
        w.pack(anchor="w", pady=5)
        return w

    label("Beyond Miles", 21, True)
    label(
        "Connect Resend"
        if mail_mode
        else "Connect Unsplash"
        if photo_mode
        else "Connect Gemini",
        14,
        True,
    )
    label(
        "Enter a new Sending access key and your Resend account email. Use the same email for Beyond Miles. No email is sent during setup."
        if mail_mode
        else "Use a fresh Unsplash Access Key. Never enter your Secret Key. Verification searches for a Paris photo."
        if photo_mode
        else "Use a free-tier project without billing. Testing sends a short sample prompt to Google. Connected trip planning sends destination, interests and pace. Never share your key in chat."
    )
    ttk.Button(
        box,
        text="Open Resend keys"
        if mail_mode
        else "Open Unsplash applications"
        if photo_mode
        else "Open Google AI Studio",
        command=lambda: webbrowser.open(
            "https://resend.com/api-keys"
            if mail_mode
            else "https://unsplash.com/oauth/applications"
            if photo_mode
            else "https://aistudio.google.com/apikey"
        ),
    ).pack(anchor="w", pady=5)
    label("Access Key" if photo_mode else "API key", 11, True)
    entry = ttk.Entry(box, show="•", width=56, font=("Segoe UI", 11))
    entry.pack(fill="x")
    entry.focus_set()
    if not photo_mode:
        label("Resend account email" if mail_mode else "Model", 11, True)
    model = ttk.Entry(box, font=("Segoe UI", 11))
    if not mail_mode:
        model.insert(0, gemini.DEFAULT_MODEL)
    if not photo_mode:
        model.pack(fill="x")
    label(
        "Windows encrypts the settings for this user. Saving checks the format only."
        if mail_mode
        else "After a successful check, Windows encrypts the key for this user. Refresh Beyond Miles to load the new settings."
    )
    status = label("", 10, True)
    pool = ThreadPoolExecutor(max_workers=1)

    def start():
        k, m = entry.get().strip(), model.get().strip()
        if not k or not m:
            return status.configure(
                text="Enter your access key." if photo_mode else "Enter both fields."
            )
        if (
            not mail_mode
            and not photo_mode
            and gemini.os.getenv("GEMINI_API_KEY", "").strip()
        ):
            return status.configure(
                text="GEMINI_API_KEY is already set in this shell. Use one configuration method."
            )
        status.configure(
            text="Saving privately…"
            if mail_mode
            else "Checking Unsplash…"
            if photo_mode
            else "Testing structured generation…"
        )
        btn.configure(state="disabled")
        entry.delete(0, "end")

        def verify():
            if mail_mode:
                return mailer.connect(k, m)
            if photo_mode:
                return photos.connect(k)
            try:
                gemini.check(k, m)
            except Exception as e:
                return gemini.message(e)
            try:
                gemini.store(k, m)
            except OSError:
                return "Windows could not save the key."
            return "Verified and saved. Close this window and refresh Beyond Miles."

        task = pool.submit(verify)

        def poll():
            if not task.done():
                return root.after(150, poll)
            btn.configure(state="normal")
            status.configure(text=task.result())

        poll()

    btn = ttk.Button(
        box,
        text="Save privately" if mail_mode else "Test and save privately",
        command=start,
    )
    btn.pack(fill="x", pady=6)
    root.mainloop()
    pool.shutdown(wait=False)


if __name__ == "__main__":
    main()
