import React, { Component } from 'react';

class ProcurementForm extends Component {
  constructor(props) {
    super(props);
    this.state = {
      value: '',
    };

    this.handleChange = this.handleChange.bind(this);
    this.handleSubmit = this.handleSubmit.bind(this);
  }

  handleChange(event) {
    this.setState({value: event.target.value});
  }

  async handleSubmit(event) {
    event.preventDefault();
    const { accounts, web3 } = this.props;
    // Here you should interact with the blockchain and submit the procurement
    // You can use web3 and accounts for this
  }

  render() {
    return (
      <div className="ProcurementForm">
        <h2>Submit a new procurement</h2>
        <form onSubmit={this.handleSubmit}>
          <label>
            Procurement details:
            <textarea value={this.state.value} onChange={this.handleChange} />
          </label>
          <input type="submit" value="Submit" />
        </form>
      </div>
    );
  }
}

export default ProcurementForm;
