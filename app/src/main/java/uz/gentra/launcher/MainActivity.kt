package uz.gentra.launcher

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.location.Geocoder
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.util.Base64
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.io.OutputStream
import java.util.Locale
import java.util.UUID
import kotlin.concurrent.thread

class MainActivity : AppCompatActivity(), LocationListener, TextToSpeech.OnInitListener {

    private lateinit var webView: WebView
    private var locationManager: LocationManager? = null
    private var tts: TextToSpeech? = null
    private var ttsReady = false

    private var btSocket: BluetoothSocket? = null
    private var obdRunning = false
    private val sppUuid: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUI()

        webView = WebView(this)
        setContentView(webView)

        setupWebView()
        requestAllPermissions()
        tts = TextToSpeech(this, this)

        webView.loadUrl("file:///android_asset/index.html")

        Handler(Looper.getMainLooper()).postDelayed({
            autoConnectSavedObd()
            triggerAutoMusicOnBoot()
        }, 3500)
    }

    private fun hideSystemUI() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        )
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val s = webView.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = true
        s.allowContentAccess = true
        s.mediaPlaybackRequiresUserGesture = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                request.grant(request.resources)
            }
        }
        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
    }

    private fun requestAllPermissions() {
        val perms = mutableListOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION,
            Manifest.permission.CAMERA
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            perms.add(Manifest.permission.BLUETOOTH_CONNECT)
            perms.add(Manifest.permission.BLUETOOTH_SCAN)
        }
        ActivityCompat.requestPermissions(this, perms.toTypedArray(), 101)
        startLocationUpdates()
    }

    @SuppressLint("MissingPermission")
    private fun startLocationUpdates() {
        try {
            locationManager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
            locationManager?.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1500L, 2f, this)
            locationManager?.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 3000L, 5f, this)
        } catch (_: Exception) {
        }
    }

    override fun onLocationChanged(location: Location) {
        val speedKmh = (location.speed * 3.6f).toInt()
        val lat = location.latitude
        val lon = location.longitude

        thread {
            var addressText = ""
            try {
                val geocoder = Geocoder(this, Locale("uz", "UZ"))
                @Suppress("DEPRECATION")
                val list = geocoder.getFromLocation(lat, lon, 1)
                if (!list.isNullOrEmpty()) {
                    val a = list[0]
                    val parts = listOfNotNull(a.adminArea, a.subAdminArea, a.subLocality, a.thoroughfare)
                        .distinct()
                    addressText = parts.joinToString(", ")
                }
            } catch (_: Exception) {
            }

            runOnUiThread {
                val safeAddr = addressText.replace("'", "\\'")
                webView.evaluateJavascript(
                    "if(window.onGpsUpdate) window.onGpsUpdate($lat, $lon, $speedKmh, '$safeAddr');",
                    null
                )
            }
        }
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            val res = tts?.setLanguage(Locale("uz", "UZ"))
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts?.setLanguage(Locale("ru", "RU"))
            }
            ttsReady = true
        }
    }

    private fun autoConnectSavedObd() {
        val prefs = getSharedPreferences("gentra_prefs", Context.MODE_PRIVATE)
        val savedMac = prefs.getString("obd_mac", null)
        if (!savedMac.isNullOrEmpty()) {
            connectToObdDevice(savedMac)
        }
    }

    private fun triggerAutoMusicOnBoot() {
        val prefs = getSharedPreferences("gentra_prefs", Context.MODE_PRIVATE)
        val autoPlay = prefs.getBoolean("auto_music", false)
        val pkg = prefs.getString("music_pkg", "") ?: ""
        if (autoPlay) {
            if (pkg.isNotEmpty() && pkg != "bt_music") {
                try {
                    val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
                    if (launchIntent != null) startActivity(launchIntent)
                } catch (_: Exception) {
                }
            }
            Handler(Looper.getMainLooper()).postDelayed({
                sendMediaKey(KeyEvent.KEYCODE_MEDIA_PLAY)
            }, 2000)
        }
    }

    private fun sendMediaKey(keyCode: Int) {
        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
        am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
    }

    @SuppressLint("MissingPermission")
    private fun connectToObdDevice(mac: String) {
        obdRunning = false
        try {
            btSocket?.close()
        } catch (_: Exception) {
        }

        thread {
            try {
                val bm = getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
                val adapter: BluetoothAdapter? = bm.adapter
                val device: BluetoothDevice = adapter?.getRemoteDevice(mac) ?: return@thread
                val socket = device.createRfcommSocketToServiceRecord(sppUuid)
                socket.connect()
                btSocket = socket
                obdRunning = true

                getSharedPreferences("gentra_prefs", Context.MODE_PRIVATE)
                    .edit().putString("obd_mac", mac).apply()

                val devName = (device.name ?: "OBDII").replace("'", "")
                runOnUiThread {
                    webView.evaluateJavascript("if(window.onObdStatus) window.onObdStatus(true, '$devName');", null)
                }

                val outS: OutputStream = socket.outputStream
                val inS: InputStream = socket.inputStream
                sendObdCmd(outS, inS, "ATZ")
                sendObdCmd(outS, inS, "ATE0")
                sendObdCmd(outS, inS, "ATSP0")

                while (obdRunning) {
                    val voltRaw = sendObdCmd(outS, inS, "ATRV")
                    val volt = Regex("""(\d+\.\d+)""").find(voltRaw)?.value ?: "14.1"

                    val tempHex = sendObdCmd(outS, inS, "0105")
                    val tempC = parseCoolant(tempHex)

                    val spdHex = sendObdCmd(outS, inS, "010D")
                    val spd = parseSpeed(spdHex)

                    runOnUiThread {
                        webView.evaluateJavascript("if(window.onObdData) window.onObdData('$volt', $tempC, $spd);", null)
                    }
                    Thread.sleep(900)
                }
            } catch (_: Exception) {
                obdRunning = false
                runOnUiThread {
                    webView.evaluateJavascript("if(window.onObdStatus) window.onObdStatus(false, '');", null)
                }
            }
        }
    }

    private fun sendObdCmd(outS: OutputStream, inS: InputStream, cmd: String): String {
        outS.write((cmd + "\r").toByteArray())
        outS.flush()
        val sb = StringBuilder()
        val start = System.currentTimeMillis()
        while (System.currentTimeMillis() - start < 700) {
            if (inS.available() > 0) {
                val c = inS.read().toChar()
                if (c == '>') break
                sb.append(c)
            } else {
                Thread.sleep(20)
            }
        }
        return sb.toString().trim()
    }

    private fun parseCoolant(raw: String): Int {
        val clean = raw.replace(" ", "")
        val idx = clean.indexOf("4105")
