async function loadExam(code, scriptUrl) {
  const [response, { prepareExam }] = await Promise.all([
    fetch("./data/" + code + ".json"),
    import(new URL("./exam/prepare-exam.js", scriptUrl).href)
  ]);
  if (!response.ok) throw new Error("HTTP " + response.status + " loading " + code);
  const data = prepareExam(await response.json(), code);
  const entryUrl = new URL("./exam/main.js", scriptUrl).href;
  const { initExam } = await import(entryUrl);
  initExam(data);
}

// Keep this browser entry point classic so currentScript provides data-exam.
{
  const script = document.currentScript;
  const code = script.dataset.exam;
  const scriptUrl = script.src || document.baseURI;
  loadExam(code, scriptUrl).catch(error => {
    console.error(error);
    const text = location.protocol === "file:"
      ? "Hãy mở trang bằng Live Server hoặc GitHub Pages để tải bộ đề " + code + "."
      : "Không tải được bộ đề " + code + ". Vui lòng kiểm tra tệp dữ liệu và tải lại trang.";
    const boot = document.getElementById("appBoot");
    if (boot) {
      boot.classList.add("is-error");
      boot.setAttribute("role", "alert");
      boot.textContent = text;
    } else {
      const message = document.createElement("p");
      message.setAttribute("role", "alert");
      message.textContent = text;
      document.body.prepend(message);
    }
  });
}
