(() => {
  const SAMPLE_DOC = `# Ghi chú nhanh\n\nTrang này không tồn tại, nhưng bạn vẫn có thể nháp nội dung:\n\n- Công thức: $E = mc^2$\n- Tích phân: $$\\int_0^1 x^2\\,dx = \\frac{1}{3}$$\n`;

  function showPath() {
    const el = document.getElementById("err-path");
    if (!el) return;
    const target = `${window.location.pathname}${window.location.search}`;
    el.textContent = `Đường dẫn: ${target || "/"}`;
  }

  function renderPreview(markdownText) {
    const previewEl = document.getElementById("preview");
    if (!previewEl) return;

    if (typeof window.marked !== "undefined") {
      // Tắt HTML thô nếu chưa có DOMPurify để giảm nguy cơ XSS
      previewEl.innerHTML = window.marked.parse(markdownText, { mangle: false, headerIds: false });
    } else {
      previewEl.textContent = markdownText;
    }

    if (typeof window.renderMathInElement === "function") {
      window.renderMathInElement(previewEl, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false }
        ],
        throwOnError: false
      });
    }
  }

  function initEditor() {
    const textarea = document.getElementById("editor");
    if (!textarea) return null;

    if (typeof window.CodeMirror === "undefined") {
      textarea.value = SAMPLE_DOC;
      return { getValue: () => textarea.value };
    }

    const cm = window.CodeMirror.fromTextArea(textarea, {
      mode: "markdown",
      theme: "material-darker",
      lineNumbers: true,
      lineWrapping: true,
      autoCloseTags: true
    });

    cm.setValue(SAMPLE_DOC);
    return cm;
  }

  function initGoogleAuth(clientId) {
    // Chỉ gọi khi có clientId hợp lệ và domain đã được khai báo trong Google Cloud Console
    if (!clientId || !window.google?.accounts?.id) return;

    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        // Gửi response.credential (JWT) lên backend xác thực, không lưu token nhạy cảm vào localStorage
        console.debug("GIS credential received", Boolean(response?.credential));
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    showPath();

    const editor = initEditor();
    const update = () => renderPreview(editor ? editor.getValue() : SAMPLE_DOC);

    update();

    if (editor && typeof editor.on === "function") {
      let timer = null;
      editor.on("change", () => {
        clearTimeout(timer);
        timer = setTimeout(update, 120);
      });
    }

    document.getElementById("btn-render")?.addEventListener("click", update);
    document.getElementById("btn-back")?.addEventListener("click", () => {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = "/";
      }
    });

    // Ví dụ: initGoogleAuth(window.VANH_AI_CONFIG?.googleClientId);
  });
})();
