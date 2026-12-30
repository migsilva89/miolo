// The updater of Miolo 0.1.71 and earlier on Windows swaps its own folder and opens this program. It runs the new
// installer, which carries a different kind of app, and says so meanwhile: that takes about a minute, and nothing else
// is on screen. scripts/window-old.ts compiles it and packs it as an update.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Miolo")]

static class Starter
{
    const string Failed = "Miolo could not finish its update. Your spaces, bots and settings are safe.\n\n"
        + "Download it again from github.com/migsilva89/miolo/releases/latest and open the installer.";

    static int Install()
    {
        string setup = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "Resources", "Miolo-Setup.exe"));

        // The installer removes nothing of the folder this runs from; the new Miolo does, once it is open.
        ProcessStartInfo start = new ProcessStartInfo(setup, "/S --force-run");
        start.UseShellExecute = false;
        start.WorkingDirectory = Path.GetTempPath();

        using (Process process = Process.Start(start))
        {
            process.WaitForExit();

            return process.ExitCode;
        }
    }

    [STAThread]
    static int Main()
    {
        int code = 1;

        Application.EnableVisualStyles();

        Form window = new Form();
        window.Text = "Miolo";
        window.ClientSize = new Size(400, 104);
        window.FormBorderStyle = FormBorderStyle.FixedDialog;
        window.StartPosition = FormStartPosition.CenterScreen;
        window.ControlBox = false;
        window.Font = SystemFonts.MessageBoxFont;
        window.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);

        Label text = new Label();
        text.Text = "Miolo is updating. This takes about a minute, then it opens by itself.";
        text.SetBounds(20, 18, 360, 36);

        ProgressBar bar = new ProgressBar();
        bar.Style = ProgressBarStyle.Marquee;
        bar.SetBounds(20, 62, 360, 16);

        window.Controls.Add(text);
        window.Controls.Add(bar);
        window.Shown += delegate
        {
            Thread work = new Thread(delegate()
            {
                try { code = Install(); } catch (Exception) { code = 1; }

                window.Invoke((MethodInvoker)window.Close);
            });
            work.IsBackground = true;
            work.Start();
        };
        Application.Run(window);

        if (code != 0)
        {
            MessageBox.Show(Failed, "Miolo", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }

        return code;
    }
}
