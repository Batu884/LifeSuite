import sys
import os
import json
import threading
from PyQt6.QtCore import QUrl, QObject, pyqtSlot, pyqtSignal, QTimer, QTime
from PyQt6.QtWidgets import QApplication, QMainWindow, QSystemTrayIcon, QMenu
from PyQt6.QtGui import QIcon, QAction
from PyQt6.QtWebEngineWidgets import QWebEngineView
from PyQt6.QtWebEngineCore import QWebEnginePage, QWebEngineSettings
from PyQt6.QtWebChannel import QWebChannel

import socket
import http.server
import socketserver

class ConsoleWebEnginePage(QWebEnginePage):
    def javaScriptConsoleMessage(self, level, message, lineNumber, sourceId):
        # Print browser console messages to standard output
        print(f"js: {message} ({sourceId}:{lineNumber})")

def find_free_port():
    # Try port 5050 first to ensure easy external tunnels
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(("127.0.0.1", 5050))
            return 5050
    except OSError:
        pass
        
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]

class FrontendHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        self.app_dir = os.path.dirname(os.path.abspath(__file__))
        directory = os.path.join(self.app_dir, "frontend")
        super().__init__(*args, directory=directory, **kwargs)
        
    def log_message(self, format, *args):
        # Silence local server request logs to keep terminal logs clean
        pass

    def end_headers(self):
        # Enable CORS headers for external devices (APKs/PWAs)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        if self.path == "/api/data":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            data_path = os.path.join(self.app_dir, "data.json")
            if os.path.exists(data_path):
                try:
                    with open(data_path, "r", encoding="utf-8") as f:
                        data = json.load(f)
                    # Cloud provider keys stay on the desktop host.
                    if "settings" in data:
                        data["settings"].pop("ai_api_key", None)
                    self.wfile.write(json.dumps(data).encode("utf-8"))
                except Exception as e:
                    # Fallback to empty if parse error
                    self.wfile.write(b"{}")
            else:
                self.wfile.write(b"{}")
            return


        super().do_GET()

    def do_POST(self):
        main_window = MainWindow.instance()
        content_length = int(self.headers.get('Content-Length', 0))
        post_data = self.rfile.read(content_length).decode('utf-8') if content_length > 0 else ""

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()

        try:
            if self.path == "/api/save":
                if main_window:
                    main_window.api.saveData(post_data)
                    self.wfile.write(json.dumps({"success": True}).encode('utf-8'))
                else:
                    self.wfile.write(json.dumps({"success": False, "error": "Main window instance not found"}).encode('utf-8'))
                return


        except Exception as e:
            self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode('utf-8'))

def start_local_server(port):
    socketserver.TCPServer.allow_reuse_address = True
    try:
        # Listen on 0.0.0.0 to allow connection from external devices on local network
        with socketserver.TCPServer(("0.0.0.0", port), FrontendHTTPRequestHandler) as httpd:
            httpd.serve_forever()
    except Exception as e:
        print(f"Local HTTP Server error: {e}")

class API(QObject):
    # Signals to send data back to JS
    dataChanged = pyqtSignal(str)
    wipeFinished = pyqtSignal(str)

    def __init__(self, parent=None):
        super().__init__(parent)
        self.parent = parent
        self.web_view = None
        self.data_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json")
        self.data = self.load_initial_data()

    def load_initial_data(self):
        if os.path.exists(self.data_file):
            try:
                with open(self.data_file, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except Exception as e:
                print(f"Error loading JSON data: {e}")
        
        # Default empty data structure
        return {
            "schedule": [
                {"id": "s1", "time": "08:00", "text": "Wake up & Drink Water", "completed": False},
                {"id": "s2", "time": "08:15", "text": "Stretch & Morning Workout", "completed": False},
                {"id": "s3", "time": "09:00", "text": "Start coding / productive work", "completed": False}
            ],
            "wishlist": [
                {"id": "w1", "name": "Mechanical Keyboard", "store": "Amazon", "price": "$99", "link": "https://amazon.com", "completed": False},
                {"id": "w2", "name": "Oversized Hoodie", "store": "Trendyol", "price": "450 TL", "link": "https://trendyol.com", "completed": False}
            ],
            "tasks": [
                {"id": "t1", "text": "Design aesthetic LifeStuff app UI", "priority": "high", "dueDate": "2026-07-20", "completed": False},
                {"id": "t2", "text": "Integrate PyQt6 backend integration", "priority": "medium", "dueDate": "2026-07-21", "completed": False}
            ],
            "activityHistory": [],
            "calories": {"dailyGoal": 2000, "entries": []},
            "settings": {
                "theme": "dark",
                "notifications": True
            }
        }

    @pyqtSlot(result=str)
    def loadData(self):
        """Loads and returns the program data as a JSON string."""
        return json.dumps(self.data)

    @pyqtSlot(str)
    def saveData(self, data_str):
        """Persist LifeSuite data locally."""
        try:
            new_data = json.loads(data_str)
            old_key = self.data.get("settings", {}).get("ai_api_key")
            if old_key:
                new_data.setdefault("settings", {}).setdefault("ai_api_key", old_key)
            self.data = new_data
            with open(self.data_file, "w", encoding="utf-8") as handle:
                json.dump(self.data, handle, indent=4)
            self.dataChanged.emit(json.dumps(self.data))
        except Exception as error:
            print(f"Error saving data: {error}")

    @pyqtSlot()
    def wipeAllData(self):
        """Erase all locally stored LifeSuite data."""
        self.data = {
            "schedule": [],
            "wishlist": [],
            "tasks": [],
            "activityHistory": [],
            "copilotMessages": [],
            "calories": {"dailyGoal": 2000, "entries": []},
            "settings": {"theme": "dark", "notifications": True},
        }
        with open(self.data_file, "w", encoding="utf-8") as handle:
            json.dump(self.data, handle, indent=4)
        self.dataChanged.emit(json.dumps(self.data))
        self.wipeFinished.emit(json.dumps({"success": True}))
        self.showNotification("Data Deleted", "All LifeSuite data was deleted from this device.")

    @pyqtSlot(str, str)
    def showNotification(self, title, message):
        """Display LifeSuite's own notification UI instead of an OS banner."""
        if self.web_view:
            title_json = json.dumps(str(title))
            message_json = json.dumps(str(message))
            self.web_view.page().runJavaScript(
                f"if (window.notify) window.notify({title_json}, {message_json}, 'info');"
            )
        else:
            print(f"LifeSuite notification: {title} - {message}")

    @pyqtSlot(str)
    def openUrl(self, url):
        """Opens a URL in the default system web browser."""
        import webbrowser
        try:
            webbrowser.open(url)
        except Exception as e:
            print(f"Error opening URL: {e}")

class MainWindow(QMainWindow):
    _instance = None
    
    @classmethod
    def instance(cls):
        return cls._instance

    def __init__(self):
        super().__init__()
        MainWindow._instance = self
        self.setWindowTitle("LifeSuite - Schedule, Wishlist & Tasks")
        self.resize(1200, 800)
        self.setMinimumSize(950, 650)

        # Set App Icon
        icon_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "icon.png")
        if os.path.exists(icon_path):
            self.setWindowIcon(QIcon(icon_path))

        # Setup System Tray
        self.setup_tray_icon()

        # Initialize Web Engine with console listener page and remote access capabilities
        self.web_view = QWebEngineView()
        self.web_page = ConsoleWebEnginePage(self.web_view)
        self.web_view.setPage(self.web_page)
        
        # Enable CORS and remote access permissions for local content
        settings = self.web_view.settings()
        settings.setAttribute(QWebEngineSettings.WebAttribute.LocalContentCanAccessRemoteUrls, True)
        settings.setAttribute(QWebEngineSettings.WebAttribute.LocalContentCanAccessFileUrls, True)
        
        self.setCentralWidget(self.web_view)

        # Setup WebChannel for JS communication
        self.channel = QWebChannel()
        self.api = API(self)
        self.api.web_view = self.web_view
        self.channel.registerObject("api", self.api)
        self.web_view.page().setWebChannel(self.channel)

        # Start local HTTP server to enable browser Cache Storage & IndexedDB (Secure Context)
        self.server_port = find_free_port()
        self.server_thread = threading.Thread(
            target=start_local_server, 
            args=(self.server_port,), 
            daemon=True
        )
        self.server_thread.start()
        
        # Load frontend via localhost URL
        self.web_view.setUrl(QUrl(f"http://127.0.0.1:{self.server_port}/index.html"))

        # Schedule Check Timer (checking every 15 seconds for alarms)
        self.timer = QTimer(self)
        self.timer.timeout.connect(self.check_alarms)
        self.timer.start(15000)  # Check every 15 seconds
        self.last_checked_minute = -1
        self.triggered_alarms = set()

    def setup_tray_icon(self):
        self.tray_icon = QSystemTrayIcon(self)
        icon_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "icon.png")
        if os.path.exists(icon_path):
            self.tray_icon.setIcon(QIcon(icon_path))
        else:
            self.tray_icon.setIcon(QIcon.fromTheme("appointment-new"))

        # Tray menu
        tray_menu = QMenu()
        show_action = QAction("Open LifeSuite", self)
        show_action.triggered.connect(self.show_and_raise)
        quit_action = QAction("Quit", self)
        quit_action.triggered.connect(QApplication.instance().quit)
        
        tray_menu.addAction(show_action)
        tray_menu.addSeparator()
        tray_menu.addAction(quit_action)
        
        self.tray_icon.setContextMenu(tray_menu)
        self.tray_icon.show()

        # Double click tray icon to show window
        self.tray_icon.activated.connect(self.on_tray_icon_activated)

    def on_tray_icon_activated(self, reason):
        if reason == QSystemTrayIcon.ActivationReason.DoubleClick:
            self.show_and_raise()

    def show_and_raise(self):
        self.show()
        self.raise_()
        self.activateWindow()

    def closeEvent(self, event):
        self.tray_icon.hide()
        event.accept()

    def check_alarms(self):
        current_time = QTime.currentTime()
        current_hour_min = current_time.toString("HH:mm")
        
        minute = current_time.minute()
        if minute != self.last_checked_minute:
            self.last_checked_minute = minute
            
            schedule = self.api.data.get("schedule", [])
            for item in schedule:
                if not item.get("completed", False):
                    item_time = item.get("time", "")
                    if item_time == current_hour_min:
                        alarm_key = f"{item.get('id')}_{item_time}"
                        if alarm_key not in self.triggered_alarms:
                            self.triggered_alarms.add(alarm_key)
                            self.api.showNotification(
                                "Schedule Alert",
                                f"Time for: {item.get('text')}"
                            )
                            self.web_view.page().runJavaScript(
                                f"if(window.triggerAlarm) {{ window.triggerAlarm('{item.get('id')}'); }}"
                            )

if __name__ == "__main__":
    app = QApplication(sys.argv)
    app.setApplicationName("LifeSuite")
    app.setOrganizationName("LifeSuiteOrg")
    
    window = MainWindow()
    window.show()
    sys.exit(app.exec())
