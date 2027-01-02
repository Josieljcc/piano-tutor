using System;
using System.Reflection;
using System.Threading;
using Windows.Devices.Enumeration;
using Windows.Devices.Midi;
using Windows.Foundation;

class Program
{
    static readonly ManualResetEvent Stop = new ManualResetEvent(false);
    static Mutex Instance;
    static string deviceId = "";

    static T Wait<T>(IAsyncOperation<T> op)
    {
        if (op.Status == AsyncStatus.Completed) return op.GetResults();
        var done = new ManualResetEvent(false);
        op.Completed = (info, status) => done.Set();
        done.WaitOne();
        return op.GetResults();
    }

    [STAThread]
    static void Main()
    {
        Console.SetOut(new System.IO.StreamWriter(Console.OpenStandardOutput()) { AutoFlush = true });
        bool created;
        Instance = new Mutex(true, "piano-tutor-midi-listen", out created);
        if (!created)
        {
            Console.WriteLine("fail open");
            return;
        }
        var sel = MidiInPort.GetDeviceSelector();
        var devs = Wait(DeviceInformation.FindAllAsync(sel));
        if (devs.Count == 0)
        {
            Console.WriteLine("fail none");
            return;
        }
        DeviceInformation info = null;
        foreach (var d in devs)
        {
            if (string.Equals(d.Name, "MIDI Piano (Bluetooth MIDI IN)", StringComparison.OrdinalIgnoreCase))
            {
                info = d;
                break;
            }
        }
        if (info == null)
        {
            Console.WriteLine("fail none");
            return;
        }
        var port = Wait(MidiInPort.FromIdAsync(info.Id));
        if (port == null)
        {
            Console.WriteLine("fail open");
            return;
        }
        deviceId = info.Id;
        var handler = new TypedEventHandler<MidiInPort, MidiMessageReceivedEventArgs>(OnMessage);
        var add = typeof(MidiInPort).GetMethod("add_MessageReceived");
        add.Invoke(port, new object[] { handler });
        var watcher = DeviceInformation.CreateWatcher(sel);
        watcher.Removed += OnRemoved;
        watcher.Start();
        var stdin = new Thread(() =>
        {
            Console.In.ReadToEnd();
            Stop.Set();
        });
        stdin.IsBackground = true;
        stdin.Start();
        Console.WriteLine("ready " + info.Name);
        while (!Stop.WaitOne(2000))
        {
            var again = Wait(DeviceInformation.FindAllAsync(sel));
            var present = false;
            foreach (var d in again)
            {
                if (string.Equals(d.Id, deviceId, StringComparison.OrdinalIgnoreCase))
                {
                    present = true;
                    break;
                }
            }
            if (!present)
            {
                Console.WriteLine("fail none");
                watcher.Stop();
                return;
            }
        }
        watcher.Stop();
    }

    static void OnRemoved(DeviceWatcher sender, DeviceInformationUpdate update)
    {
        if (!string.Equals(update.Id, deviceId, StringComparison.OrdinalIgnoreCase)) return;
        Console.WriteLine("fail none");
        Stop.Set();
    }

    static void OnMessage(MidiInPort sender, MidiMessageReceivedEventArgs e)
    {
        try
        {
            var on = e.Message as MidiNoteOnMessage;
            var off = e.Message as MidiNoteOffMessage;
            if (on != null && on.Velocity > 0)
                Console.WriteLine("on " + on.Note);
            else if (on != null)
                Console.WriteLine("off " + on.Note);
            else if (off != null)
                Console.WriteLine("off " + off.Note);
        }
        catch (Exception)
        {
            Console.WriteLine("fail open");
            Stop.Set();
        }
    }
}
