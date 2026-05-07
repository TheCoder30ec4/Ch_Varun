export default function ContactPage() {
  return (
    <div className="contact">
      <div className="contact-wrap">
        {/* Left — headline + direct links */}
        <div className="contact-left">
          <h2>
            Let's build
            <br />
            something <em>good.</em>
          </h2>
          <p className="lead">
            Have a project in mind, want to collaborate, or just want to say hi?
            I'd love to hear from you.
          </p>

          <a
            href="mailto:varun30ec4@gmail.com"
            className="email"
          >
            varun30ec4@gmail.com
            <span className="arrow">↗</span>
          </a>

          <div className="contact-channels">
            <a
              href="https://github.com/TheCoder30ec4"
              target="_blank"
              rel="noreferrer"
              className="channel"
            >
              <span className="k">GitHub</span>
              <span className="v">@TheCoder30ec4</span>
            </a>
            <a
              href="https://www.linkedin.com/in/ch-varun/"
              target="_blank"
              rel="noreferrer"
              className="channel"
            >
              <span className="k">LinkedIn</span>
              <span className="v">in/chvarun</span>
            </a>
            <a
              href="https://twitter.com/chvarun"
              target="_blank"
              rel="noreferrer"
              className="channel"
            >
              <span className="k">X / Twitter</span>
              <span className="v">@chvarun</span>
            </a>
          </div>
        </div>

        {/* Right — form */}
        <form
          className="contact-form"
          onSubmit={(e) => e.preventDefault()}
        >
          <h3>Send a message</h3>

          <div className="field">
            <label>Name</label>
            <input type="text" placeholder="Your name" />
          </div>

          <div className="field">
            <label>Email</label>
            <input type="email" placeholder="your@email.com" />
          </div>

          <div className="field">
            <label>Message</label>
            <textarea
              placeholder="Tell me about your project..."
              rows={4}
            />
          </div>

          <button className="submit" type="submit">
            Send Message
            <span className="arrow">→</span>
          </button>
        </form>
      </div>
    </div>
  );
}
