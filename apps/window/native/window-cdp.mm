// Talks the Chrome DevTools Protocol to one Electrobun CEF view, in-process, with no debugging port. The window
// loads this library (window-cdp.ts) and hands it a BrowserView pointer; the library reads the view's CefBrowser
// from Electrobun's CEFWebViewImpl and uses CEF's own SendDevToolsMessage and AddDevToolsMessageObserver.
// Built by scripts/cdp-bridge.ts against the headers of the CEF version Electrobun ships.
#import <Foundation/Foundation.h>
#import <objc/runtime.h>
#include <atomic>
#include <deque>
#include <map>
#include <mutex>
#include <string>
#include "include/cef_browser.h"
#include "include/cef_devtools_message_observer.h"

namespace {

std::mutex inboxLock;
std::deque<std::string> inbox;
std::map<int, CefRefPtr<CefRegistration>> registrations;
std::map<int, CefRefPtr<CefBrowser>> browsers;
std::atomic<int> nextHandle{1};

void deliver(int handle, const std::string& json) {
  std::lock_guard<std::mutex> guard(inboxLock);
  inbox.push_back(std::to_string(handle) + "\n" + json);
}

class Observer : public CefDevToolsMessageObserver {
 public:
  explicit Observer(int handle) : handle_(handle) {}
  bool OnDevToolsMessage(CefRefPtr<CefBrowser>, const void* message, size_t size) override {
    deliver(handle_, std::string(static_cast<const char*>(message), size));
    return true;
  }
 private:
  int handle_;
  IMPLEMENT_REFCOUNTING(Observer);
};

CefBrowser* browserOf(id view) {
  if (!view || strcmp(object_getClassName(view), "CEFWebViewImpl") != 0) return nullptr;
  Ivar ivar = class_getInstanceVariable(object_getClass(view), "_browser");
  if (!ivar) return nullptr;
  return *reinterpret_cast<CefBrowser**>(reinterpret_cast<char*>((__bridge void*)view) + ivar_getOffset(ivar));
}

}  // namespace

extern "C" int miolo_cdp_attach(void* view) {
  const int handle = nextHandle++;
  dispatch_async(dispatch_get_main_queue(), ^{
    CefBrowser* browser = browserOf((__bridge id)view);
    if (!browser) {
      deliver(handle, "{\"mioloError\":\"not-a-cef-view\"}");
      return;
    }
    browsers[handle] = browser;
    registrations[handle] = browser->GetHost()->AddDevToolsMessageObserver(new Observer(handle));
    deliver(handle, "{\"mioloAttached\":true}");
  });
  return handle;
}

extern "C" void miolo_cdp_send(int handle, const char* json) {
  std::string message(json);
  dispatch_async(dispatch_get_main_queue(), ^{
    auto found = browsers.find(handle);
    if (found == browsers.end() || !found->second->GetHost()->SendDevToolsMessage(message.data(), message.size())) {
      deliver(handle, "{\"mioloError\":\"send-failed\",\"message\":" + message + "}");
    }
  });
}

extern "C" void miolo_cdp_detach(int handle) {
  dispatch_async(dispatch_get_main_queue(), ^{
    registrations.erase(handle);
    browsers.erase(handle);
  });
}

// Returns the next message as "<handle>\n<json>", or NULL; the caller frees it with miolo_cdp_free.
extern "C" char* miolo_cdp_poll() {
  std::lock_guard<std::mutex> guard(inboxLock);
  if (inbox.empty()) return nullptr;
  char* out = strdup(inbox.front().c_str());
  inbox.pop_front();
  return out;
}

extern "C" void miolo_cdp_free(char* message) { free(message); }
